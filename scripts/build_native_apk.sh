#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="$ROOT_DIR/native-android"
BUILD_DIR="/tmp/kumpi-native-apk-build"
SDK_DIR="/opt/android-sdk"
BUILD_TOOLS="$SDK_DIR/build-tools/34.0.0"
ANDROID_JAR="$SDK_DIR/platforms/android-34/android.jar"

KEY_PEM="$ROOT_DIR/scripts/keystore/kumpi_release.key.pem"
CERT_PEM="$ROOT_DIR/scripts/keystore/kumpi_release.cert.pem"
P12_FILE="$ROOT_DIR/scripts/keystore/kumpi_release.p12"
P12_PASS="KumpiMarketUG2026"

OUT_APK_1="$ROOT_DIR/public/KumpiMarketUganda.apk"
OUT_APK_2="$ROOT_DIR/public/kumpi-market.apk"

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/res_flat" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex"

# 1. Generate circular anti-aliased round launcher icons + adaptive foreground
python3 - <<PYEOF
import os
from PIL import Image, ImageDraw

src = Image.open("$ROOT_DIR/public/pwa-512x512.png").convert("RGBA")
res_dir = "$APP_DIR/res"

def make_round(img, size):
    big = size * 4
    resized = img.resize((big, big), Image.Resampling.LANCZOS)
    mask = Image.new("L", (big, big), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, big - 1, big - 1), fill=255)
    out = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    out.paste(resized, (0, 0), mask)
    return out.resize((size, size), Image.Resampling.LANCZOS)

densities = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

for folder, px in densities.items():
    d = os.path.join(res_dir, folder)
    os.makedirs(d, exist_ok=True)
    round_icon = make_round(src, px)
    round_icon.save(os.path.join(d, "ic_launcher.png"), "PNG")
    round_icon.save(os.path.join(d, "ic_launcher_round.png"), "PNG")

os.makedirs(os.path.join(res_dir, "drawable-nodpi"), exist_ok=True)
fg = Image.new("RGBA", (432, 432), (0, 0, 0, 0))
logo_inner = make_round(src, 300)
fg.paste(logo_inner, ((432 - 300) // 2, (432 - 300) // 2), logo_inner)
fg.save(os.path.join(res_dir, "drawable-nodpi", "ic_launcher_foreground.png"), "PNG")
make_round(src, 256).save(os.path.join(res_dir, "drawable-nodpi", "app_logo.png"), "PNG")
print("Generated round icons OK")
PYEOF

# 2. Compile & link Android resources with aapt2
"$BUILD_TOOLS/aapt2" compile --dir "$APP_DIR/res" -o "$BUILD_DIR/res_compiled.zip"
"$BUILD_TOOLS/aapt2" link \
  -o "$BUILD_DIR/unaligned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$APP_DIR/AndroidManifest.xml" \
  --java "$BUILD_DIR/gen" \
  --min-sdk-version 23 \
  --target-sdk-version 34 \
  --version-code 4 \
  --version-name "3.1.0" \
  "$BUILD_DIR/res_compiled.zip"

# 3. Compile native Java sources -> JVM bytecode -> Dalvik classes.dex
find "$APP_DIR/src" "$BUILD_DIR/gen" -name "*.java" > "$BUILD_DIR/sources.txt"
javac --release 8 -encoding UTF-8 \
  -classpath "$ANDROID_JAR" \
  -d "$BUILD_DIR/classes" \
  @"$BUILD_DIR/sources.txt"

"$BUILD_TOOLS/d8" --release --min-api 23 --lib "$ANDROID_JAR" \
  --output "$BUILD_DIR/dex" \
  $(find "$BUILD_DIR/classes" -name "*.class")

# 4. Pack classes.dex into unaligned APK, zipalign, and sign (v1+v2+v3)
python3 - <<PYEOF
import zipfile
with zipfile.ZipFile("$BUILD_DIR/unaligned.apk", "a", zipfile.ZIP_DEFLATED) as z:
    z.write("$BUILD_DIR/dex/classes.dex", "classes.dex")
PYEOF

"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/aligned.apk"

mkdir -p "$(dirname "$P12_FILE")"
if [ ! -f "$KEY_PEM" ] || [ ! -f "$CERT_PEM" ]; then
  openssl req -x509 -newkey rsa:2048 -nodes \
    -keyout "$KEY_PEM" -out "$CERT_PEM" -days 10000 -sha256 \
    -subj "/C=UG/ST=Central/L=Kampala/O=Kumpi Market Uganda/CN=Kumpi Market Uganda"
fi
openssl pkcs12 -export -in "$CERT_PEM" -inkey "$KEY_PEM" \
  -out "$P12_FILE" -name kumpikey -passout "pass:$P12_PASS"

"$BUILD_TOOLS/apksigner" sign \
  --ks "$P12_FILE" \
  --ks-type PKCS12 \
  --ks-pass "pass:$P12_PASS" \
  --key-pass "pass:$P12_PASS" \
  --ks-key-alias kumpikey \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "$OUT_APK_1" \
  "$BUILD_DIR/aligned.apk"

cp "$OUT_APK_1" "$OUT_APK_2"
rm -f "${OUT_APK_1}.idsig" "${OUT_APK_2}.idsig"

"$BUILD_TOOLS/apksigner" verify --verbose "$OUT_APK_1"
ls -lh "$OUT_APK_1" "$OUT_APK_2"
