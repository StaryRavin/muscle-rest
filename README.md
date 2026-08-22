# Muscle Rest — прототип (web + Android WebView)

Демо трекера восстановления мышц: отметил тренировку → мышца уходит в восстановление, после — таймер отдыха вверх для приоритизации.

```
web/       статический прототип (открывается в браузере как есть)
android/   тонкая WebView-обёртка → APK
tools/     offline-сборка APK без Android SDK
```

---

## web/ — прототип

- `index.html` — разметка: статусбар, аппбар, секции «Готовы» / «Восстанавливаются», снэкбар
- `style.css` — токены Material 3 dark, карточки, прогресс-кольца, морфинг-выпадашка (`.dd*`)
- `app.js` — вся логика; состояние сохраняется в `localStorage`
- `img2/` — SVG-ассеты: `body_front/back.svg` (силуэт) + оверлей на каждую мышцу

### Логика (app.js)

- `state[id] = { t: trainedAt_ms, rec: recovery_ms } | null` (null = ещё не тренировалась)
- Режимы — таблица `MODES`: разминка `REC_LIGHT = 12ч`, обычная `REC_NORMAL = 36ч` (24+12), тяжёлая `REC_HARD = 60ч` (48+12).
  Из неё же строятся пункты выпадашки, так что новый режим добавляется одной строкой (но проверьте `max-height` у `.dd-menu`)
- Восстанавливается: `now < t + rec`; иначе готова, отдых считается от `t + rec` вверх
- Готовые сортируются по отдыху (дольше — выше); не тренированные — в самом верху
- `vnow()` = `Date.now() + timeOffset`; кнопка ⏩ в аппбаре мотает +6ч (демо)
- Ничего не считается в фоне: хранится момент тренировки, остаток вычисляется из часов при открытии
- Тик раз в секунду обновляет таймеры точечно, полный ререндер только при смене статуса

### Сохранение

Ключ `muscle-rest.v1` в `localStorage`: `{ v, timeOffset, state }`.
Пишется синхронно при каждом изменении (отметка, сброс, отмена, перемотка), читается на старте.

Хранится только момент тренировки `t` и длительность `rec` — таймер нигде не «тикает»,
поэтому свёрнутое приложение, перезагрузка телефона и простой в неделю обрабатываются
одинаково и бесплатно. Часы — `Date.now()` (epoch UTC): переживают перезагрузку и смену
часового пояса, в отличие от `SystemClock.elapsedRealtime()`. Метка в будущем (часы
перевели назад) подрезается при чтении, битые данные игнорируются.

### Ассеты мышц

Пути из [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) (MIT), канвас 724×1448.
Карточки режут зоны через `viewBox` (таблица `CROPS` в app.js: [x, y, w, h]); руки/плечи — кроп одной руки.
Зелёная подсветка готовых — CSS `hue-rotate` поверх красного оверлея.

### Запуск

Статика, сборки нет: открыть `web/index.html` или любой static-сервер.

---

## android/ — обёртка

Одна `Activity` с `WebView`, которая грузит `file:///android_asset/index.html`.
Содержимое `web/` попадает в APK как assets (`assets.srcDirs = ["../../web"]` в `app/build.gradle`), так что прототип правится в одном месте.

`applicationId` — `rest.muscle.app`, minSdk 24.

Обычная сборка:

```bash
cd android
./gradlew assembleDebug     # или открыть папку android/ в Android Studio
```

## tools/ — offline-сборка APK

`tools/build-apk.sh` собирает APK **без Android SDK и Gradle** — пригодится там, где недоступны `dl.google.com` / `maven.google.com`.

Использует только:

- `aapt2`, зашитый внутрь `apktool.jar` ([releases](https://github.com/iBotPeaches/Apktool/releases))
- smali-ассемблер оттуда же: `android/app/src/main/smali/**` → `classes.dex`
- любой `android.jar` (API ≥ 29) как `-I` для aapt2
- `jarsigner` из JDK

```bash
tools/build-apk.sh /path/to/apktool.jar /path/to/android.jar build
# -> build/muscle-rest.apk
```

Два нюанса этого пути:

- `android/app/src/main/smali/MainActivity.smali` — ручной эквивалент `MainActivity.java`. **При правке Java его надо править тоже**; Gradle эту папку игнорирует.
- Подпись только v1 (`jarsigner`), поэтому offline-сборка ставит `targetSdkVersion 29` — Android требует v2+ начиная с targetSdk 30. Gradle-сборка таких ограничений не имеет.

## Известные ограничения прототипа

- Шрифт Roboto Flex тянется с Google Fonts, офлайн подставляется системный.
- Уведомлений и виджета нет: для них состояние придётся вынести из `localStorage`
  в нативное хранилище — WebView-storage системе недоступен.
- Декоративный статусбар нарисован внутри страницы и дублирует настоящий системный.
