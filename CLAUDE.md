# Контекст проекта для Claude Code

Этот файл — передача дел из сессии Claude (Cowork), где проект был собран.
Claude Code читает `CLAUDE.md` из корня проекта автоматически.

## Что это

Прототип трекера восстановления мышц. Пришёл архивом `muscle-rest.zip`
(Downloads/Telegram Desktop) как **статический веб-прототип** — не Android-проект.
В этой сессии к нему добавлена Android-обёртка и собран APK.

Структура и детали — в `README.md`. Коротко:

```
web/       прототип как был в архиве, ни строчки не менялось
android/   Gradle-проект: одна Activity с WebView на file:///android_asset/index.html
tools/     offline-сборка APK без Android SDK
```

## Что уже сделано

- `web/` — содержимое архива, перенесено без изменений.
- `android/` — Gradle-проект (AGP 8.5.2, compileSdk 34, minSdk 24, applicationId `rest.muscle.app`).
  `assets.srcDirs = ["../../web"]`, так что прототип правится в одном месте.
- Иконка: сгенерирована скриптом (кольцо восстановления), 5 плотностей в `android/app/src/main/res/mipmap-*`.
- `tools/build-apk.sh` — сборка APK без Android SDK и Gradle.
- Один коммит на ветке `main`. **Не запушено** — см. «Что осталось».

## Собранные APK

В `Downloads\muscle-rest\` лежат два, подписаны **разными** ключами:

- `muscle-rest-0.1.0.apk` (82 КБ) — актуальный, собран Gradle 8.9 из этого репозитория.
  versionCode 2, targetSdk 34, подпись v2. Внутри прототип с сохранением и «разминкой».
- `muscle-rest-1.0.apk` (78 КБ) — старый, из offline-сборки (`tools/build-apk.sh`),
  targetSdk 29, подпись v1. Прототип без сохранения. Оставлен для истории.

Ни один на устройстве не запускался.

## Локальный тулчейн (поставлен в этой сессии)

- JDK 17: `C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot` (winget `Microsoft.OpenJDK.17`)
- Android SDK: `C:\Android\sdk` — cmdline-tools, platform-tools, `platforms;android-34`, `build-tools;34.0.0`
- Gradle 8.9: `C:\Android	ools\gradle-8.9` (нужен был один раз, чтобы сгенерировать wrapper)

В PATH ничего не прописано. Для сборки:

```powershell
$env:JAVA_HOME = "C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot"
$env:ANDROID_HOME = "C:\Android\sdk"
cd android; .\gradlew.bat assembleDebug
```

## Что осталось

1. ~~Запушить в GitHub~~ — **сделано:** https://github.com/StaryRavin/muscle-rest

2. ~~Сохранение состояния~~ — **сделано.** `web/app.js`: `save()`/`load()`,
   ключ `muscle-rest.v1` в `localStorage`. Заодно убран демо-сид (он переписывал
   сохранённое состояние при каждом запуске) — первый запуск теперь чистый.

3. ~~Собрать через Gradle~~ — **сделано.** Wrapper (8.9) теперь в репозитории:

   ```bash
   cd android && ./gradlew assembleDebug
   ```

   Собранный APK: `app/build/outputs/apk/debug/app-debug.apk`, targetSdk 34,
   подпись v2. Нужен `android/local.properties` с `sdk.dir` (в .gitignore).

   **На телефоне ещё не запускался.** Ставить через
   `C:\Android\platform-toolsdb.exe install -r <apk>`.
   Если на устройстве стоит старый `muscle-rest-1.0.apk` — сначала `adb uninstall
   rest.muscle.app`: он подписан другим ключом (jarsigner vs debug-keystore Gradle),
   и установка поверх упадёт с `INSTALL_FAILED_UPDATE_INCOMPATIBLE`.

4. **Проверить на телефоне.** Play Protect ругается на сайдлоад debug-подписи —
   это ожидаемо, ставить через «Все равно установить» или `adb install`.

## Грабли, о которых стоит помнить

- **Версия задаётся только в `android/app/build.gradle`.** `tools/build-apk.sh`
  вычитывает `versionCode`/`versionName` оттуда через `awk '$1 == "versionCode"'`
  (сравнение с `$1` нужно, чтобы не поймать строки-комментарии). Раньше версия была
  продублирована в скрипте и разъезжалась.
  Схема: `versionName` = `0.x.y` до первого релиза, `versionCode` — просто счётчик,
  растёт на 1 и никогда не уменьшается.

- **smali дублирует Java.** `android/app/src/main/smali/rest/muscle/app/MainActivity.smali` —
  ручной эквивалент `MainActivity.java`, нужен только для `tools/build-apk.sh`.
  Правишь Java — правь и его. Gradle эту папку игнорирует.
- **targetSdk 29 в offline-сборке.** `jarsigner` умеет только подпись v1, а Android
  требует v2+ начиная с targetSdk 30. Gradle-сборка ставит targetSdk 34 и подписывает
  нормально — расхождение намеренное.
- **Шрифт тянется с Google Fonts.** Офлайн подставляется системный. Если хочется
  стабильного вида — положить Roboto Flex в `web/` локально.
- **Декоративный статусбар** нарисован внутри `index.html` и на телефоне дублирует
  настоящий системный. Артефакт прототипа, не баг обёртки.

## Как собиралась offline-версия (если понадобится повторить)

```bash
tools/build-apk.sh /path/to/apktool.jar /path/to/android.jar build
# -> build/muscle-rest.apk
```

- `apktool.jar` — из [releases](https://github.com/iBotPeaches/Apktool/releases),
  внутри лежит прибитый `prebuilt/linux/aapt2_64` и smali-ассемблер.
- `android.jar` — любой API ≥ 29, например из `$ANDROID_HOME/platforms/android-34/`.
