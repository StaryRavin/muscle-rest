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

## Собранный APK

`muscle-rest-1.0.apk` (78 КБ) лежит рядом с репозиторием в `Downloads\muscle-rest\`.
Подписан debug-ключом, `targetSdkVersion 29`. Проверено: `aapt2 dump badging`,
`jarsigner -verify`, сверка всех 14 вызовов Android API из dex с сигнатурами в `android.jar`,
рендер прототипа в headless Chromium с `file://` (карточки и SVG-схемы отрисовываются).
На устройстве не запускался — эмулятора в той сессии не было.

## Что осталось

1. **Запушить в GitHub.** Та сессия крутилась в облачном контейнере без доступа
   к терминалу и credentials этой машины, поэтому пуш не сделан. Локально:

   ```bash
   gh repo create muscle-rest --public --source=. --remote=origin --push
   ```

2. **Сохранение состояния** (обсуждалось, решили пока не трогать).
   Сейчас `state` в `web/app.js` живёт только в памяти: закрыл приложение — отметки
   о тренировках пропали. Для реального использования нужен `localStorage`
   (сериализовать `state` + `timeOffset`, читать при старте).

3. **Собрать через Gradle и проверить на телефоне.** На машине с Android SDK
   нормальный путь — `cd android && ./gradlew assembleDebug`; тогда используется
   `MainActivity.java`, а не smali, и подпись/targetSdk без ограничений offline-сборки.
   Gradle wrapper в репозиторий не положен — сгенерируется при первом открытии
   в Android Studio, либо `gradle wrapper`.

## Грабли, о которых стоит помнить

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
