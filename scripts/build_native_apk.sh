#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="$ROOT_DIR/native-android"
BUILD_DIR="/tmp/kumpi-native-apk-build"
SDK_DIR="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-/opt/android-sdk}}"
BUILD_TOOLS="$SDK_DIR/build-tools/34.0.0"
if [ ! -d "$BUILD_TOOLS" ] && [ -d "$SDK_DIR/build-tools" ]; then
  BUILD_TOOLS="$(find "$SDK_DIR/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -n 1)"
fi
ANDROID_JAR="$SDK_DIR/platforms/android-34/android.jar"
if [ ! -f "$ANDROID_JAR" ] && [ -d "$SDK_DIR/platforms" ]; then
  ANDROID_JAR="$(find "$SDK_DIR/platforms" -name "android.jar" | sort -V | tail -n 1)"
fi

KEY_PEM="$ROOT_DIR/scripts/keystore/kumpi_release.key.pem"
CERT_PEM="$ROOT_DIR/scripts/keystore/kumpi_release.cert.pem"
P12_FILE="$ROOT_DIR/scripts/keystore/kumpi_release.p12"
P12_PASS="KumpiMarketUG2026"

OUT_APK_1="$ROOT_DIR/public/KumpiMarketUganda.apk"
OUT_APK_2="$ROOT_DIR/public/kumpi-market.apk"

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/res_flat" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex"

# 1. Generate APK-only launcher icons from dedicated icon asset + internal header/splash logos
RES_DIR="$APP_DIR/res"
APK_ICON_SRC="$ROOT_DIR/public/brand-emblem.png"
SRC_LOGO="$ROOT_DIR/public/brand-emblem.png"
mkdir -p "$RES_DIR/drawable-nodpi"
rm -rf "$RES_DIR/mipmap-anydpi-v26"

for spec in "mipmap-mdpi:48" "mipmap-hdpi:72" "mipmap-xhdpi:96" "mipmap-xxhdpi:144" "mipmap-xxxhdpi:192"; do
  folder="${spec%%:*}"
  px="${spec##*:}"
  mkdir -p "$RES_DIR/$folder"
  HALF=$((px / 2))
  INNER=$((px * 96 / 100))
  # Standard launcher icon (crisp full-frame on clean white canvas for OEM launcher masks)
  convert -size "${px}x${px}" xc:white \
    \( "$APK_ICON_SRC" -filter Lanczos -resize "${INNER}x${INNER}" \) -gravity center -composite \
    "PNG32:$RES_DIR/$folder/ic_launcher.png"
  # Round launcher icon (crisp anti-aliased full-bleed circular alpha clip)
  convert -size "${px}x${px}" xc:white \
    \( "$APK_ICON_SRC" -filter Lanczos -resize "${px}x${px}" \) -gravity center -composite \
    \( -size "${px}x${px}" xc:none -fill white -draw "circle ${HALF},${HALF} ${HALF},1" \) \
    -alpha off -compose CopyOpacity -composite \
    "PNG32:$RES_DIR/$folder/ic_launcher_round.png"
done

convert -size 256x256 xc:white \
  \( "$SRC_LOGO" -filter Lanczos -resize 240x240 \) -gravity center -composite \
  \( -size 256x256 xc:none -fill white -draw "circle 128,128 128,2" \) \
  -alpha off -compose CopyOpacity -composite \
  "PNG32:$RES_DIR/drawable-nodpi/app_logo.png"

rm -f "$RES_DIR/drawable-nodpi/ic_launcher_foreground.png"

# Square white-backed logo for top header bar & hero badge
convert "$SRC_LOGO" -filter Lanczos -resize 236x236 -gravity center -background white -extent 256x256 \
  "$RES_DIR/drawable-nodpi/app_logo_square.png"
echo "Generated crisp APK launcher icons & internal header logo OK"

# Copy real marketplace hero & category assets into APK assets/images for instant 0ms loading & >= 2 MB bundle
mkdir -p "$BUILD_DIR/assets/images"
if [ -d "$ROOT_DIR/public/assets/images" ]; then
  cp -f "$ROOT_DIR/public/assets/images/"* "$BUILD_DIR/assets/images/" 2>/dev/null || true
fi

# 2. Compile & link Android resources + bundled assets with aapt2
"$BUILD_TOOLS/aapt2" compile --dir "$APP_DIR/res" -o "$BUILD_DIR/res_compiled.zip"
"$BUILD_TOOLS/aapt2" link \
  -o "$BUILD_DIR/unaligned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$APP_DIR/AndroidManifest.xml" \
  --java "$BUILD_DIR/gen" \
  -A "$BUILD_DIR/assets" \
  --min-sdk-version 21 \
  --target-sdk-version 34 \
  --version-code 18 \
  --version-name "3.4.3" \
  "$BUILD_DIR/res_compiled.zip"

# 3. Compile native Java sources -> JVM bytecode -> Dalvik classes.dex
find "$APP_DIR/src" "$BUILD_DIR/gen" -name "*.java" > "$BUILD_DIR/sources.txt"
javac --release 8 -encoding UTF-8 \
  -classpath "$ANDROID_JAR" \
  -d "$BUILD_DIR/classes" \
  @"$BUILD_DIR/sources.txt"

"$BUILD_TOOLS/d8" --release --min-api 21 --lib "$ANDROID_JAR" \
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

APK_BYTES="$(stat -c%s "$OUT_APK_1")"
echo "Signed APK size: ${APK_BYTES} bytes"
if [ "$APK_BYTES" -lt 2097152 ]; then
  echo "ERROR: APK size ${APK_BYTES} is below required 2 MB minimum (2097152 bytes)!"
  exit 1
fi

"$BUILD_TOOLS/apksigner" verify --verbose "$OUT_APK_1"
ls -lh "$OUT_APK_1" "$OUT_APK_2"
