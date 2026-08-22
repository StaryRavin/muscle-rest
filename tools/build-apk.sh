#!/usr/bin/env bash
# Offline-сборка APK без Android SDK и Gradle.
#
# Зачем: обычный путь (Android Studio / Gradle) требует maven.google.com и dl.google.com.
# Этот скрипт использует только:
#   - aapt2, зашитый внутрь apktool.jar (github releases)
#   - smali-ассемблер оттуда же -> classes.dex из android/app/src/main/smali
#   - android.jar (любой API >= 29) как -I для aapt2
#   - jarsigner из JDK (подпись v1; поэтому targetSdkVersion=29)
#
# Обычная сборка: открыть папку android/ в Android Studio и собрать как всегда,
# тогда используется MainActivity.java, а не smali.
#
# Usage: tools/build-apk.sh <path-to-apktool.jar> <path-to-android.jar> [outdir]
set -euo pipefail

APKTOOL="${1:?apktool.jar}"
ANDROID_JAR="${2:?android.jar}"
OUT="${3:-build}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MAIN="$ROOT/android/app/src/main"
WORK="$OUT/work"

# Версия берётся из app/build.gradle, чтобы offline-сборка не разъезжалась с Gradle.
GRADLE_FILE="$ROOT/android/app/build.gradle"
VERSION_CODE="$(awk '$1 == "versionCode" {print $2; exit}' "$GRADLE_FILE")"
VERSION_NAME="$(awk '$1 == "versionName" {gsub(/"/, "", $2); print $2; exit}' "$GRADLE_FILE")"
[ -n "$VERSION_CODE" ] && [ -n "$VERSION_NAME" ] || {
  echo "не удалось вычитать versionCode/versionName из $GRADLE_FILE" >&2
  exit 1
}
echo "версия: $VERSION_NAME ($VERSION_CODE)"

rm -rf "$OUT" && mkdir -p "$WORK/compiled" "$OUT"

# 0. aapt2 из apktool.jar
unzip -o -q "$APKTOOL" 'prebuilt/linux/aapt2_64' -d "$WORK"
AAPT2="$WORK/prebuilt/linux/aapt2_64"
chmod +x "$AAPT2"

# 1. assets = веб-прототип
mkdir -p "$WORK/assets"
cp -r "$ROOT/web/." "$WORK/assets/"

# 2. ресурсы (иконка)
"$AAPT2" compile --dir "$MAIN/res" -o "$WORK/res.zip"

# 2b. манифест: Gradle держит package в namespace, aapt2 требует его в манифесте
python3 - "$MAIN/AndroidManifest.xml" "$WORK/AndroidManifest.xml" <<'PY'
import re, sys
src, dst = sys.argv[1], sys.argv[2]
xml = open(src, encoding="utf-8").read()
assert 'package=' not in xml.split('>')[0] + '>', "package уже задан в манифесте"
xml = re.sub(r'(<manifest\b)', r'\1 package="rest.muscle.app"', xml, count=1)
open(dst, "w", encoding="utf-8").write(xml)
PY

# 3. link -> apk без кода
"$AAPT2" link \
  -I "$ANDROID_JAR" \
  --manifest "$WORK/AndroidManifest.xml" \
  -A "$WORK/assets" \
  --min-sdk-version 24 --target-sdk-version 29 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  -o "$WORK/unsigned.apk" \
  "$WORK/res.zip"

# 4. smali -> classes.dex
mkdir -p "$WORK/drv"
cat > "$WORK/drv/SmaliDex.java" <<'JAVA'
import brut.directory.ExtFile;
import java.io.File;
public class SmaliDex {
    public static void main(String[] a) throws Exception {
        brut.androlib.src.SmaliBuilder.build(new ExtFile(new File(a[0])), new File(a[1]), Integer.parseInt(a[2]));
    }
}
JAVA
javac -cp "$APKTOOL" -d "$WORK/drv" "$WORK/drv/SmaliDex.java"
java -cp "$APKTOOL:$WORK/drv" SmaliDex "$MAIN/smali" "$WORK/classes.dex" 24

# 5. classes.dex в apk
( cd "$WORK" && zip -q -X "unsigned.apk" classes.dex )

# 6. подпись (debug-ключ)
KS="$WORK/debug.keystore"
keytool -genkeypair -v -keystore "$KS" -storepass android -keypass android \
  -alias muscle -keyalg RSA -keysize 2048 -validity 10950 \
  -dname "CN=Muscle Rest Debug, OU=dev, O=muscle-rest, C=RS" >/dev/null 2>&1

cp "$WORK/unsigned.apk" "$OUT/muscle-rest.apk"
jarsigner -keystore "$KS" -storepass android -keypass android \
  -sigalg SHA256withRSA -digestalg SHA-256 \
  "$OUT/muscle-rest.apk" muscle >/dev/null

echo "OK -> $OUT/muscle-rest.apk"
