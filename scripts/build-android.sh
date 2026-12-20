#!/usr/bin/env bash
# Baut die signierte Android-App (APK). Wird von GitHub Actions aufgerufen.
set -euxo pipefail
RUN="${GITHUB_RUN_NUMBER:-1}"
node --version; npm --version; java -version 2>&1 | head -n 1
export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
echo "ANDROID_HOME=$ANDROID_HOME"; ls "$ANDROID_HOME" || true
SDKM=$(ls "$ANDROID_HOME"/cmdline-tools/*/bin/sdkmanager 2>/dev/null | sort -V | tail -n 1 || true)
if [ -n "$SDKM" ]; then yes | "$SDKM" --licenses >/dev/null || true; fi

npm install --no-audit --no-fund
npm test

npx cap add android
# Firebase für Push-Nachrichten (Paket de.quiznoyaiba.app)
cp android-firebase/google-services.json android/app/google-services.json
sed -i "s/versionCode 1$/versionCode ${RUN}/" android/app/build.gradle
sed -i "s/versionName \"1.0\"/versionName \"2.0.${RUN}\"/" android/app/build.gradle
grep -E "versionCode|versionName" android/app/build.gradle

npx @capacitor/assets generate --android \
  --iconBackgroundColor "#0b1120" --iconBackgroundColorDark "#0b1120" \
  --splashBackgroundColor "#0b1120" --splashBackgroundColorDark "#0b1120"
npx cap sync android

(cd android && chmod +x gradlew && ./gradlew assembleRelease --no-daemon --stacktrace)

BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -n 1)
UNSIGNED=$(find android/app/build/outputs/apk/release -name "*.apk" | head -n 1)
"$BT/zipalign" -p -f 4 "$UNSIGNED" aligned.apk
"$BT/apksigner" sign --ks android-signing/release.keystore --ks-pass env:KS_PASS \
  --ks-key-alias quiz --key-pass env:KS_PASS --out quiz-no-yaiba.apk aligned.apk
"$BT/apksigner" verify --print-certs quiz-no-yaiba.apk | head -n 3
ls -la quiz-no-yaiba.apk
