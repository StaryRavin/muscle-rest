package rest.muscle.app;

import android.app.Activity;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import java.util.Locale;

/**
 * Тонкая WebView-обёртка над статическим прототипом из ../../../web.
 * Файлы веб-приложения кладутся в assets/ и грузятся с file:///android_asset/index.html.
 *
 * Схема file:// намеренно оставлена: в localStorage этого origin лежат отметки
 * о тренировках. Переезд на WebViewAssetLoader (https://appassets.androidplatform.net)
 * сменил бы origin и осиротил бы хранилище — счётчики сбросились бы.
 */
public class MainActivity extends Activity {

    private WebView web;

    /** Последние измеренные insets в CSS-пикселях: left, top, right, bottom. */
    private float[] insetsCss;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WebView w = new WebView(this);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);   // localStorage: здесь живут отметки о тренировках
        s.setAllowFileAccess(true);
        // SVG-оверлеи мышц грузятся из соседних file:// файлов внутри inline <svg>
        s.setAllowFileAccessFromFileURLs(true);

        w.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                // Insets могли прийти раньше, чем страница успела загрузиться,
                // и тот вызов ушёл в пустоту — отдаём их ещё раз.
                pushInsets();
            }
        });

        this.web = w;
        setContentView(w);
        listenForInsets(w);

        w.loadUrl("file:///android_asset/index.html");

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerBackCallback();
        }
    }

    /**
     * Начиная с targetSdk 35 окно всегда edge-to-edge: содержимое рисуется под
     * системными панелями. Высоты панелей уезжают в CSS-переменные --inset-*,
     * а отступы и размытие делает уже страница.
     *
     * Padding на самом WebView не годится: он режет область прокрутки, и список
     * упирается в невидимую границу вместо того, чтобы уезжать под статусбар.
     */
    private void listenForInsets(WebView w) {
        w.setOnApplyWindowInsetsListener((v, windowInsets) -> {
            remember(windowInsets);
            pushInsets();
            return windowInsets;
        });
        // Если первая рассылка insets прошла до того, как мы повесили слушатель,
        // без этого он не вызвался бы до следующего изменения конфигурации.
        w.requestApplyInsets();
    }

    private void remember(WindowInsets wi) {
        if (wi == null) return;
        int l, t, r, b;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Insets bars = wi.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            l = bars.left; t = bars.top; r = bars.right; b = bars.bottom;
        } else {
            l = wi.getSystemWindowInsetLeft();
            t = wi.getSystemWindowInsetTop();
            r = wi.getSystemWindowInsetRight();
            b = wi.getSystemWindowInsetBottom();
        }
        float d = getResources().getDisplayMetrics().density;
        insetsCss = new float[] { l / d, t / d, r / d, b / d };
    }

    private void pushInsets() {
        if (web == null) return;
        // Страховка: если слушатель почему-то не сработал, спрашиваем окно напрямую.
        // Прошлая версия молча оставалась без отступа именно из-за этого.
        if (insetsCss == null) remember(web.getRootWindowInsets());
        if (insetsCss == null) return;

        String js = String.format(Locale.US,
                "document.documentElement.style.setProperty('--inset-left','%.1fpx');"
              + "document.documentElement.style.setProperty('--inset-top','%.1fpx');"
              + "document.documentElement.style.setProperty('--inset-right','%.1fpx');"
              + "document.documentElement.style.setProperty('--inset-bottom','%.1fpx');",
                insetsCss[0], insetsCss[1], insetsCss[2], insetsCss[3]);
        web.evaluateJavascript(js, null);
    }

    /**
     * Начиная с targetSdk 36 система вызывает зарегистрированный колбэк, а не
     * onBackPressed(), — без этого «назад» перестал бы ходить по истории WebView.
     */
    private void registerBackCallback() {
        getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                () -> {
                    if (!goBack()) finish();
                });
    }

    private boolean goBack() {
        WebView w = this.web;
        if (w != null && w.canGoBack()) {
            w.goBack();
            return true;
        }
        return false;
    }

    /** Путь для API < 33, где OnBackInvokedDispatcher ещё нет. */
    @Override
    public void onBackPressed() {
        if (!goBack()) super.onBackPressed();
    }
}
