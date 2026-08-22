# Контекст проекта для Claude Code

## Что это

Трекер восстановления мышц: отметил тренировку → мышца уходит в восстановление,
после — таймер отдыха идёт вверх, чтобы понимать, что дольше всего простаивает.

Изначально пришёл архивом как статический веб-прототип. Сейчас это веб-приложение
плюс тонкая Android-обёртка над ним. Детали — в `README.md`.

```
web/       прототип: вся логика здесь
android/   Gradle-проект: одна Activity с WebView на file:///android_asset/index.html
```

## Состояние

- **Репозиторий:** https://github.com/StaryRavin/muscle-rest (public, ветка `main`).
- **Сохранение работает.** `save()`/`load()` в `web/app.js`, ключ `muscle-rest.v1`
  в `localStorage`, формат `{ v, timeOffset, state }`.
- **Режимы тренировки:** разминка 12 ч, обычная 36 ч, тяжёлая 60 ч — таблица `MODES`
  в `app.js`, пункты выпадашки строятся из неё.
- **Тулчейн современный:** AGP 9.3.1, Gradle 9.5, compileSdk/targetSdk 37 (Android 17),
  minSdk 24. Wrapper в репозитории.
- **На телефоне ещё не запускался.** Установка проверялась, работа приложения — нет.

## Формат данных — не менять

Требование владельца: **при обновлениях счётчики не должны сбрасываться.**
Отсюда несколько запретов:

- Ключ `muscle-rest.v1` и форма `{ v, timeOffset, state }`, где
  `state[id] = { t, rec } | null`, остаются как есть. Поле `v` — задел на миграцию:
  если формат всё же придётся менять, поднимаем `v` и пишем конвертацию из v1,
  а не бросаем старые данные.
- **Нельзя уходить с `file://` на `WebViewAssetLoader`.** Это сменит origin
  (`https://appassets.androidplatform.net`), а `localStorage` привязан к origin —
  все отметки осиротеют. Именно поэтому в `MainActivity` до сих пор
  `setAllowFileAccessFromFileURLs(true)`, хотя это и не лучшая практика.
- **Нельзя менять debug-ключ подписи.** Другая подпись = переустановка с нуля,
  а вместе с ней стирается каталог данных приложения. Пока Gradle использует
  дефолтный `~/.android/debug.keystore`, `adb install -r` данные сохраняет.

## Собранные APK

Лежат в `Downloads\muscle-rest\`, подписаны **разными** ключами:

- `muscle-rest-0.1.0.apk` (115 КБ) — актуальный. versionCode 2, targetSdk 37,
  подпись v2, debug-keystore Gradle.
- `muscle-rest-1.0.apk` (78 КБ) — реликт первой offline-сборки, targetSdk 29,
  подпись v1, без сохранения состояния. Ставить поверх нельзя.

## Локальный тулчейн

Поставлен в этой сессии, в PATH не прописан:

- JDK 17: `C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot` (winget `Microsoft.OpenJDK.17`)
- Android SDK: `C:\Android\sdk` — cmdline-tools, platform-tools,
  `platforms;android-34`, `platforms;android-37.1`, `build-tools;34.0.0`, `build-tools;37.0.0`
- Gradle 9.5 качает сам wrapper. Отдельный Gradle 8.9 в `C:\Android\tools\gradle-8.9`
  нужен был один раз для генерации wrapper, больше не используется.

Сборка:

```powershell
$env:JAVA_HOME = "C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot"
$env:ANDROID_HOME = "C:\Android\sdk"
cd android; .\gradlew.bat assembleDebug
```

Установка (Play Protect ругается на debug-подпись — это ожидаемо,
в диалоге надо жать неприметную ссылку «Все равно установить»):

```powershell
C:\Android\platform-tools\adb.exe install -r ..\muscle-rest-0.1.0.apk
```

## Что осталось

1. **Запустить на телефоне и проверить**, что сохранение переживает перезапуск
   приложения и перезагрузку устройства.
2. **Убрать демо-перемотку** — кнопка ⏩ в аппбаре (`#ffBtn`, `timeOffset`).
   Обязательна к удалению перед уведомлениями: Java не знает о виртуальном времени,
   будильники встанут по настоящим часам и разойдутся с экраном.
3. **Уведомления и виджет.** Меняют архитектуру: `localStorage` системе недоступен,
   состояние придётся вынести в SharedPreferences через `addJavascriptInterface`,
   плюс `AlarmManager`/WorkManager на `t + rec`, приёмник `BOOT_COMPLETED`
   (будильники не переживают перезагрузку) и `AppWidgetProvider`.
   Отсчёт в шторке рисуется системой: `setWhen(readyAt)` + `setUsesChronometer(true)`
   + `setChronometerCountDown(true)`, обновлять уведомление вручную не надо.
   Переезд состояния в prefs — как раз тот случай, когда нужна миграция из v1.
4. **Шрифт локально.** Roboto Flex тянется с Google Fonts, офлайн подставляется
   системный.

## Грабли

- **Версия задаётся только в `android/app/build.gradle`.** Схема: `versionName` =
  `0.x.y` до первого релиза, `versionCode` — счётчик, растёт на 1 и не уменьшается.
- **AGP 9 тянет `kotlin-stdlib` по умолчанию**, хотя Kotlin в проекте нет.
  Исключён в `app/build.gradle`: без этого debug-APK пухнет со 115 КБ до ~940 КБ
  (в release его вырезал бы R8, но в debug минификация выключена).
- **Insets обязательны на targetSdk 35+.** Окно всегда edge-to-edge;
  `applyInsetPadding()` в `MainActivity` отодвигает страницу на высоту системных
  панелей. Без этого шапка уезжает под статусбар.
- **Back обрабатывается дважды.** С targetSdk 36 система зовёт колбэк из
  `OnBackInvokedDispatcher` (регистрируется на API 33+), а `onBackPressed()`
  оставлен для API < 33. Отсюда предупреждение компилятора про deprecated API —
  оно ожидаемое, не чините его удалением метода.
- **Инкрементальная сборка врёт про размер APK.** После смены зависимостей
  меряйте размер только после `gradlew clean assembleDebug` — иначе на диске
  остаётся APK от предыдущего прогона.
- **Демо-перемотка сохраняется вместе с состоянием.** `timeOffset` пишется
  в `localStorage`; иначе после перезапуска время «отматывалось» бы назад
  и мышцы возвращались в восстановление.
