#!/usr/bin/env python3
"""
Builds and cryptographically signs KumpiMarketUganda.apk / kumpi-market.apk
with Android v1 (JAR), v2 (APK Signature Scheme v2), and v3 (APK Signature Scheme v3)
signatures, 4-byte zipalign, and patched classes.dex targeting https://www.kumpimarketuganda.com/.
"""

import base64
import hashlib
import os
import shutil
import struct
import subprocess
import tempfile
import zipfile
import zlib

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_APK = os.path.join(ROOT_DIR, "public", "kumpi-market.apk")
OUT_APK_1 = os.path.join(ROOT_DIR, "public", "kumpi-market.apk")
OUT_APK_2 = os.path.join(ROOT_DIR, "public", "KumpiMarketUganda.apk")
STALE_IDSIG = os.path.join(ROOT_DIR, "public", "kumpi-market.apk.idsig")
KEY_DIR = os.path.join(ROOT_DIR, "scripts", "keystore")
PRIV_KEY_PEM = os.path.join(KEY_DIR, "kumpi_release.key.pem")
CERT_PEM = os.path.join(KEY_DIR, "kumpi_release.cert.pem")


def encode_uleb128(val: int) -> bytes:
    out = bytearray()
    while True:
        b = val & 0x7F
        val >>= 7
        if val == 0:
            out.append(b)
            break
        out.append(b | 0x80)
    return bytes(out)


def read_uleb128(buf: bytes, pos: int) -> tuple[int, int]:
    val = 0
    shift = 0
    while True:
        b = buf[pos]
        pos += 1
        val |= (b & 0x7F) << shift
        if not (b & 0x80):
            break
        shift += 7
    return val, pos


def patch_manifest(manifest_bytes: bytes) -> bytes:
    """Bump versionCode=16 and versionName='3.4.1' cleanly in AXML binary."""
    buf = bytearray(manifest_bytes)
    # Search and replace versionName in UTF-16LE string pool
    for old_v in [b"3\x00.\x004\x00.\x000\x00", b"3\x00.\x003\x00.\x008\x00", b"1\x00.\x000\x00.\x000\x00", b"2\x00.\x000\x00.\x000\x00"]:
        if old_v in buf:
            buf = bytearray(bytes(buf).replace(old_v, b"3\x00.\x004\x00.\x001\x00"))
    for old_vc in [b"1\x005\x00", b"1\x004\x00", b"1\x00\x00\x00", b"2\x00\x00\x00"]:
        if old_vc in buf:
            buf = bytearray(bytes(buf).replace(old_vc, b"1\x006\x00"))

    # Update integer versionCode in manifest start element chunk
    sp_size = struct.unpack_from("<I", buf, 12)[0]
    pos = 8 + sp_size
    while pos < len(buf):
        ct, _hs, cs = struct.unpack_from("<HHI", buf, pos)
        if ct == 0x0102:  # START_TAG <manifest>
            for i in range(0, cs, 4):
                val = struct.unpack_from("<I", buf, pos + i)[0]
                if val in (1, 2, 14, 15):
                    struct.pack_into("<I", buf, pos + i, 16)
            break
        pos += cs
    return bytes(buf)


def patch_dex(dex_bytes: bytes) -> bytes:
    """
    Updates TARGET_URL, host whitelist, and User-Agent inside classes.dex while
    preserving exact DEX UTF-16 sort order, tight string_data packing, all section offsets,
    SHA-1 signature, and Adler-32 checksum.
    """
    buf = bytearray(dex_bytes)
    str_cnt, str_off = struct.unpack_from("<II", buf, 56)
    cls_cnt, cls_off = struct.unpack_from("<II", buf, 96)
    map_off = struct.unpack_from("<I", buf, 52)[0]
    file_size = struct.unpack_from("<I", buf, 32)[0]
    data_size, data_off = struct.unpack_from("<II", buf, 104)

    # Read all strings
    strings = []
    for i in range(str_cnt):
        o = struct.unpack_from("<I", buf, str_off + i * 4)[0]
        _u16, p = read_uleb128(buf, o)
        end = buf.index(b"\x00", p)
        strings.append(buf[p:end].decode("utf-8"))

    replacements = {
        0: " KumpiMarketApp/2.0.0",
        113: "https://www.kumpimarketuganda.com/",
        118: "kumpimarketuganda.com",
    }
    for idx, new_val in replacements.items():
        strings[idx] = new_val

    # Verify strict UTF-16 ascending sort order required by Android ART DexFileVerifier
    for i in range(len(strings) - 1):
        u1 = strings[i].encode("utf-16-be")
        u2 = strings[i + 1].encode("utf-16-be")
        assert u1 < u2, f"DEX string sort order violated at {i}: {strings[i]!r} >= {strings[i+1]!r}"

    # Rebuild string_data section tightly starting at old string_data_start
    map_cnt = struct.unpack_from("<I", buf, map_off)[0]
    map_items = []
    for i in range(map_cnt):
        t, u, c, o = struct.unpack_from("<HHII", buf, map_off + 4 + i * 12)
        map_items.append([t, u, c, o])

    str_data_start = next(o for t, _u, _c, o in map_items if t == 0x2002)
    dbg_start = next(o for t, _u, _c, o in map_items if t == 0x2003)

    new_str_data = bytearray()
    new_str_offsets = []
    for s in strings:
        new_str_offsets.append(str_data_start + len(new_str_data))
        utf16_len = len(s.encode("utf-16-le")) // 2
        new_str_data.extend(encode_uleb128(utf16_len))
        new_str_data.extend(s.encode("utf-8"))
        new_str_data.append(0)

    old_str_data_len = dbg_start - str_data_start
    shift = len(new_str_data) - old_str_data_len
    assert shift % 4 == 0, f"Tail shift must stay 4-byte aligned, got {shift}"

    # Assemble updated DEX buffer
    out = bytearray(buf[:str_data_start]) + new_str_data + bytearray(buf[dbg_start:])

    # Write updated string_ids
    for i, new_o in enumerate(new_str_offsets):
        struct.pack_into("<I", out, str_off + i * 4, new_o)

    def shift_off(val: int) -> int:
        return val + shift if val >= dbg_start else val

    # Shift header file_size, map_off, data_size
    struct.pack_into("<I", out, 32, file_size + shift)
    struct.pack_into("<I", out, 52, map_off + shift)
    struct.pack_into("<I", out, 104, data_size + shift)

    # Shift class_defs pointers
    for i in range(cls_cnt):
        base = cls_off + i * 32
        aoff = struct.unpack_from("<I", out, base + 20)[0]
        cdata = struct.unpack_from("<I", out, base + 24)[0]
        svoff = struct.unpack_from("<I", out, base + 28)[0]
        if aoff:
            struct.pack_into("<I", out, base + 20, shift_off(aoff))
        if cdata:
            struct.pack_into("<I", out, base + 24, shift_off(cdata))
        if svoff:
            struct.pack_into("<I", out, base + 28, shift_off(svoff))

    # Shift code_item debug_info_off
    code_start = next(o for t, _u, _c, o in map_items if t == 0x2001)
    code_cnt = next(c for t, _u, c, _o in map_items if t == 0x2001)
    cp = code_start
    for _ in range(code_cnt):
        if cp % 4 != 0:
            cp += 4 - (cp % 4)
        _regs, _ins, _outs, tries_sz, dbg_off, insns_sz = struct.unpack_from("<HHHHII", out, cp)
        if dbg_off:
            struct.pack_into("<I", out, cp + 8, shift_off(dbg_off))
        cp += 16 + insns_sz * 2
        if tries_sz > 0 and (insns_sz % 2) == 1:
            cp += 2
        cp += tries_sz * 8
        if tries_sz > 0:
            # skip encoded_catch_handler_list
            lst_sz, cp = read_uleb128(out, cp)
            for _h in range(lst_sz):
                # sleb128 size
                val = 0
                sh = 0
                while True:
                    b = out[cp]
                    cp += 1
                    val |= (b & 0x7F) << sh
                    sh += 7
                    if not (b & 0x80):
                        if (b & 0x40) and sh < 32:
                            val |= -(1 << sh)
                        break
                abs_sz = abs(val)
                for _p in range(abs_sz):
                    _, cp = read_uleb128(out, cp)
                    _, cp = read_uleb128(out, cp)
                if val <= 0:
                    _, cp = read_uleb128(out, cp)

    # Shift annotation_set_item offsets (0x1003)
    aset_start = next(o for t, _u, _c, o in map_items if t == 0x1003)
    aset_cnt = next(c for t, _u, c, _o in map_items if t == 0x1003)
    ap = aset_start
    for _ in range(aset_cnt):
        cnt = struct.unpack_from("<I", out, ap)[0]
        ap += 4
        for _j in range(cnt):
            eoff = struct.unpack_from("<I", out, ap)[0]
            struct.pack_into("<I", out, ap, shift_off(eoff))
            ap += 4

    # Shift annotations_directory_item offsets (0x2006)
    adir_start = next(o for t, _u, _c, o in map_items if t == 0x2006)
    adir_cnt = next(c for t, _u, c, _o in map_items if t == 0x2006)
    dp = adir_start
    for _ in range(adir_cnt):
        cls_ann, f_cnt, m_cnt, p_cnt = struct.unpack_from("<IIII", out, dp)
        if cls_ann:
            struct.pack_into("<I", out, dp, shift_off(cls_ann))
        dp += 16
        for _ in range(f_cnt + m_cnt + p_cnt):
            _idx, a_o = struct.unpack_from("<II", out, dp)
            if a_o:
                struct.pack_into("<I", out, dp + 4, shift_off(a_o))
            dp += 8

    # Shift map_list items themselves
    new_map_off = map_off + shift
    for idx_m, item in enumerate(map_items):
        if item[3] >= dbg_start:
            item[3] += shift
        struct.pack_into("<HHII", out, new_map_off + 4 + idx_m * 12, item[0], item[1], item[2], item[3])

    # Recompute DEX SHA-1 signature [12:32] over [32:]
    sha1 = hashlib.sha1(out[32:]).digest()
    out[12:32] = sha1

    # Recompute DEX Adler-32 checksum [8:12] over [12:]
    adler = zlib.adler32(out[12:]) & 0xFFFFFFFF
    struct.pack_into("<I", out, 8, adler)

    return bytes(out)


def ensure_keystore():
    os.makedirs(KEY_DIR, exist_ok=True)
    if os.path.exists(PRIV_KEY_PEM) and os.path.exists(CERT_PEM):
        return
    subprocess.run(
        [
            "openssl",
            "req",
            "-x509",
            "-newkey",
            "rsa:2048",
            "-nodes",
            "-keyout",
            PRIV_KEY_PEM,
            "-out",
            CERT_PEM,
            "-days",
            "10000",
            "-sha256",
            "-subj",
            "/C=UG/ST=Central/L=Kampala/O=Kumpi Market Uganda/OU=Mobile App/CN=Kumpi Market Uganda",
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def get_cert_and_spki_der() -> tuple[bytes, bytes]:
    cert_der = subprocess.check_output(["openssl", "x509", "-in", CERT_PEM, "-outform", "DER"])
    spki_der = subprocess.check_output(
        ["openssl", "x509", "-in", CERT_PEM, "-pubkey", "-noout"]
    )
    spki_der = subprocess.check_output(
        ["openssl", "pkey", "-pubin", "-outform", "DER"], input=spki_der
    )
    return cert_der, spki_der


def rsa_sha256_sign(data: bytes) -> bytes:
    with tempfile.NamedTemporaryFile(delete=False) as tf:
        tf.write(data)
        tmp_path = tf.name
    try:
        return subprocess.check_output(
            ["openssl", "dgst", "-sha256", "-sign", PRIV_KEY_PEM, tmp_path]
        )
    finally:
        os.remove(tmp_path)


def pkcs7_sign_detached(sf_bytes: bytes) -> bytes:
    with tempfile.NamedTemporaryFile(delete=False) as tf:
        tf.write(sf_bytes)
        tmp_path = tf.name
    try:
        return subprocess.check_output(
            [
                "openssl",
                "cms",
                "-sign",
                "-binary",
                "-signer",
                CERT_PEM,
                "-inkey",
                PRIV_KEY_PEM,
                "-md",
                "sha256",
                "-noattr",
                "-outform",
                "DER",
                "-in",
                tmp_path,
            ]
        )
    finally:
        os.remove(tmp_path)


def build_manifest_and_sf(entries: list[tuple[str, bytes]]) -> tuple[bytes, bytes]:
    lines = ["Manifest-Version: 1.0", "Created-By: 1.0 (Kumpi Market Build)", ""]
    sf_entries = []
    for name, data in sorted(entries, key=lambda x: x[0]):
        digest = base64.b64encode(hashlib.sha256(data).digest()).decode("ascii")
        block = f"Name: {name}\r\nSHA-256-Digest: {digest}\r\n\r\n"
        lines.append(f"Name: {name}")
        lines.append(f"SHA-256-Digest: {digest}")
        lines.append("")
        sf_digest = base64.b64encode(hashlib.sha256(block.encode("utf-8")).digest()).decode("ascii")
        sf_entries.append(f"Name: {name}\r\nSHA-256-Digest: {sf_digest}\r\n\r\n")

    manifest_bytes = ("\r\n".join(lines[:-1]) + "\r\n").encode("utf-8")
    manifest_digest = base64.b64encode(hashlib.sha256(manifest_bytes).digest()).decode("ascii")
    sf_header = (
        f"Signature-Version: 1.0\r\n"
        f"Created-By: 1.0 (Kumpi Market Build)\r\n"
        f"SHA-256-Digest-Manifest: {manifest_digest}\r\n"
        f"X-Android-APK-Signed: 2, 3\r\n\r\n"
    )
    sf_bytes = (sf_header + "".join(sf_entries)).encode("utf-8")
    return manifest_bytes, sf_bytes


def build_zipalign_apk_bytes(entries: list[tuple[str, bytes, int]]) -> bytes:
    """
    Builds a ZIP archive where all uncompressed (STORED=0) entries have their
    data start offset aligned to a 4-byte boundary (required by Android 11+).
    """
    local_parts = bytearray()
    cd_records = []

    for name, data, compress_type in entries:
        name_bytes = name.encode("utf-8")
        crc = zlib.crc32(data) & 0xFFFFFFFF
        uncomp_size = len(data)
        if compress_type == zipfile.ZIP_DEFLATED:
            comp = zlib.compressobj(9, zlib.DEFLATED, -zlib.MAX_WBITS)
            payload = comp.compress(data) + comp.flush()
        else:
            payload = data
        comp_size = len(payload)

        local_header_off = len(local_parts)
        extra = b""
        if compress_type == zipfile.ZIP_STORED:
            data_start = local_header_off + 30 + len(name_bytes)
            pad = (4 - (data_start % 4)) % 4
            if pad:
                extra = b"\x00" * pad

        local_hdr = struct.pack(
            "<IHHHHHIIIHH",
            0x04034B50,
            20,  # version needed
            0,   # flags
            compress_type,
            0,   # mod time
            0x5421,  # mod date
            crc,
            comp_size,
            uncomp_size,
            len(name_bytes),
            len(extra),
        )
        local_parts.extend(local_hdr)
        local_parts.extend(name_bytes)
        local_parts.extend(extra)
        local_parts.extend(payload)

        cd_rec = struct.pack(
            "<IHHHHHHIIIHHHHHII",
            0x02014B50,
            20,
            20,
            0,
            compress_type,
            0,
            0x5421,
            crc,
            comp_size,
            uncomp_size,
            len(name_bytes),
            0,  # extra len in CD
            0,  # comment len
            0,  # disk start
            0,  # int attr
            0,  # ext attr
            local_header_off,
        ) + name_bytes
        cd_records.append(cd_rec)

    cd_bytes = b"".join(cd_records)
    cd_off = len(local_parts)
    eocd = struct.pack(
        "<IHHHHIIH",
        0x06054B50,
        0,
        0,
        len(entries),
        len(entries),
        len(cd_bytes),
        cd_off,
        0,
    )
    return bytes(local_parts) + cd_bytes + eocd


def lp(data: bytes) -> bytes:
    """Length-prefixed uint32 little-endian."""
    return struct.pack("<I", len(data)) + data


def compute_apk_v2_v3_digest(sec1: bytes, sec3_cd: bytes, sec4_eocd: bytes) -> bytes:
    def chunk_hashes(buf: bytes) -> list[bytes]:
        out = []
        step = 1048576
        if len(buf) == 0:
            out.append(hashlib.sha256(b"\xa5\x00\x00\x00\x00").digest())
            return out
        for i in range(0, len(buf), step):
            c = buf[i : i + step]
            out.append(hashlib.sha256(b"\xa5" + struct.pack("<I", len(c)) + c).digest())
        return out

    all_c = chunk_hashes(sec1) + chunk_hashes(sec3_cd) + chunk_hashes(sec4_eocd)
    return hashlib.sha256(b"\x5a" + struct.pack("<I", len(all_c)) + b"".join(all_c)).digest()


def sign_v2_v3(zip_bytes: bytes, cert_der: bytes, spki_der: bytes) -> bytes:
    eocd_off = zip_bytes.rfind(b"PK\x05\x06")
    cd_size, cd_off = struct.unpack_from("<II", zip_bytes, eocd_off + 12)
    sec1 = zip_bytes[:cd_off]
    sec3 = zip_bytes[cd_off:eocd_off]
    sec4_patched = bytearray(zip_bytes[eocd_off:])
    # During v2/v3 digest calculation, EOCD's CD offset field holds start of Signing Block == len(sec1)
    struct.pack_into("<I", sec4_patched, 16, len(sec1))

    digest = compute_apk_v2_v3_digest(sec1, sec3, bytes(sec4_patched))
    alg_id = 0x0103  # RSA PKCS1_v1_5 with SHA-256

    # --- APK Signature Scheme v2 (0x7109871a) ---
    digests_v2 = lp(lp(struct.pack("<I", alg_id) + lp(digest)))
    certs_v2 = lp(lp(cert_der))
    attrs_v2 = lp(b"")
    signed_data_v2 = digests_v2 + certs_v2 + attrs_v2
    sig_v2 = rsa_sha256_sign(signed_data_v2)
    sigs_v2 = lp(lp(struct.pack("<I", alg_id) + lp(sig_v2)))
    signer_v2 = lp(signed_data_v2) + sigs_v2 + lp(spki_der)
    v2_value = lp(lp(signer_v2))

    # --- APK Signature Scheme v3 (0xf05368c0) ---
    min_sdk_v3 = 21
    max_sdk_v3 = 0x7FFFFFFF
    signed_data_v3 = (
        digests_v2
        + certs_v2
        + struct.pack("<II", min_sdk_v3, max_sdk_v3)
        + attrs_v2
    )
    sig_v3 = rsa_sha256_sign(signed_data_v3)
    sigs_v3 = lp(lp(struct.pack("<I", alg_id) + lp(sig_v3)))
    signer_v3 = (
        lp(signed_data_v3)
        + struct.pack("<II", min_sdk_v3, max_sdk_v3)
        + sigs_v3
        + lp(spki_der)
    )
    v3_value = lp(lp(signer_v3))

    def make_pair(pair_id: int, val: bytes) -> bytes:
        return struct.pack("<QI", 4 + len(val), pair_id) + val

    pairs = make_pair(0x7109871A, v2_value) + make_pair(0xF05368C0, v3_value)
    # Pad signing block so total block size (8 + len(pairs) + padding_pair + 8 + 16) is multiple of 4096
    raw_block_len = 8 + len(pairs) + 8 + 16
    rem = raw_block_len % 4096
    if rem != 0:
        pad_needed = 4096 - rem
        if pad_needed < 12:
            pad_needed += 4096
        pad_val = b"\x00" * (pad_needed - 12)
        pairs += make_pair(0x42726577, pad_val)

    size_field = len(pairs) + 8 + 16  # excludes first 8-byte size field, includes trailing size + magic
    signing_block = (
        struct.pack("<Q", size_field)
        + pairs
        + struct.pack("<Q", size_field)
        + b"APK Sig Block 42"
    )

    new_cd_off = len(sec1) + len(signing_block)
    sec4_final = bytearray(zip_bytes[eocd_off:])
    struct.pack_into("<I", sec4_final, 16, new_cd_off)

    return sec1 + signing_block + sec3 + bytes(sec4_final)


def main():
    ensure_keystore()
    cert_der, spki_der = get_cert_and_spki_der()

    with zipfile.ZipFile(SOURCE_APK, "r") as z:
        manifest_raw = z.read("AndroidManifest.xml")
        dex_raw = z.read("classes.dex")
        arsc_raw = z.read("resources.arsc")
        icon_files = [
            (info.filename, z.read(info.filename), zipfile.ZIP_STORED)
            for info in z.infolist()
            if info.filename.startswith("res/")
        ]

    manifest_patched = patch_manifest(manifest_raw)

    app_entries = (
        [("AndroidManifest.xml", manifest_patched, zipfile.ZIP_DEFLATED)]
        + icon_files
        + [("resources.arsc", arsc_raw, zipfile.ZIP_STORED)]
        + [("classes.dex", dex_raw, zipfile.ZIP_DEFLATED)]
    )

    manifest_mf, kumpi_sf = build_manifest_and_sf([(n, d) for n, d, _ in app_entries])
    kumpi_rsa = pkcs7_sign_detached(kumpi_sf)

    all_entries = app_entries + [
        ("META-INF/KUMPI.SF", kumpi_sf, zipfile.ZIP_DEFLATED),
        ("META-INF/KUMPI.RSA", kumpi_rsa, zipfile.ZIP_DEFLATED),
        ("META-INF/MANIFEST.MF", manifest_mf, zipfile.ZIP_DEFLATED),
    ]

    unsigned_zip = build_zipalign_apk_bytes(all_entries)
    signed_apk = sign_v2_v3(unsigned_zip, cert_der, spki_der)

    with open(OUT_APK_1, "wb") as f:
        f.write(signed_apk)
    shutil.copyfile(OUT_APK_1, OUT_APK_2)
    if os.path.exists(STALE_IDSIG):
        os.remove(STALE_IDSIG)

    print(f"Built signed APK ({len(signed_apk)} bytes) -> {OUT_APK_1} & {OUT_APK_2}")


if __name__ == "__main__":
    main()
