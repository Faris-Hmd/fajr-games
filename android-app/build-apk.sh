#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$APP_DIR/.." && pwd)"
SDK="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$SDK/build-tools/35.0.0"
PLATFORM_JAR="$SDK/platforms/android-35/android.jar"

BUILD_DIR="$APP_DIR/build"
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/compiled_res" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex"

# Sync latest web assets, dictionary words & Arabic meanings
node -e "const fs=require('fs'); const d=require('$ROOT_DIR/lib/dictionary'); const m=require('$ROOT_DIR/lib/meanings'); fs.writeFileSync('$APP_DIR/assets/words.txt', [...d.DICTIONARY_SET].join('\n'), 'utf8'); fs.writeFileSync('$APP_DIR/assets/common_words.txt', [...d.COMMON_WORDS_SET].join('\n'), 'utf8'); fs.writeFileSync('$APP_DIR/assets/meanings.txt', [...m.MEANINGS_MAP.entries()].map(([k,v])=>k+'\t'+v).join('\n'), 'utf8');"
rm -rf "$APP_DIR/assets/public"
cp -r "$ROOT_DIR/public" "$APP_DIR/assets/public"

echo "1. Compiling Android resources with aapt2..."
"$BUILD_TOOLS/aapt2" compile --dir "$APP_DIR/res" -o "$BUILD_DIR/compiled_res/res.zip"

echo "2. Linking resources & assets into base APK..."
"$BUILD_TOOLS/aapt2" link \
  -o "$BUILD_DIR/unaligned.apk" \
  -I "$PLATFORM_JAR" \
  --manifest "$APP_DIR/AndroidManifest.xml" \
  -A "$APP_DIR/assets" \
  --java "$BUILD_DIR/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  "$BUILD_DIR/compiled_res/res.zip"

echo "3. Compiling Java sources..."
find "$APP_DIR/src" "$BUILD_DIR/gen" -name "*.java" > "$BUILD_DIR/sources.txt"
javac --release 11 \
  -classpath "$PLATFORM_JAR" \
  -d "$BUILD_DIR/classes" \
  -encoding UTF-8 \
  @"$BUILD_DIR/sources.txt"

echo "4. Converting bytecode to Android DEX with d8..."
"$BUILD_TOOLS/d8" \
  --min-api 24 \
  --lib "$PLATFORM_JAR" \
  --output "$BUILD_DIR/dex" \
  $(find "$BUILD_DIR/classes" -name "*.class")

echo "5. Packaging classes.dex into APK..."
(cd "$BUILD_DIR/dex" && zip -q -u "$BUILD_DIR/unaligned.apk" classes.dex)

echo "6. Zipaligning APK..."
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/aligned.apk"

echo "7. Signing APK with debug/release keystore..."
KEYSTORE="$APP_DIR/tahaddi-debug.keystore"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass android123 \
    -keypass android123 \
    -alias tahaddi \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Tahaddi Al-Mufradat, O=LAN Game, C=SD" >/dev/null 2>&1
fi

OUT_APK="$ROOT_DIR/tahaddi-al-mufradat.apk"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass pass:android123 \
  --key-pass pass:android123 \
  --ks-key-alias tahaddi \
  --out "$OUT_APK" \
  "$BUILD_DIR/aligned.apk"

"$BUILD_TOOLS/apksigner" verify --verbose "$OUT_APK" | head -n 6
ls -lh "$OUT_APK"
echo "✅ APK built successfully: $OUT_APK"
