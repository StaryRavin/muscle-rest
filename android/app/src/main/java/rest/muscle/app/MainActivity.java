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

/**
 * Тонкая WebView-обёртка над статическим прототипом из ../../../web.
 * Файлы веб-приложения кладутся в assets/ и грузятся с file:///android_asset/index.html.
 *
 * Схема file:// намеренно оставлена: в localStorage этого origin лежат отметки
 * о тренировках. Переезд на WebViewAssetLoader (https://appassets.androidplatform.net)
 * сменил бы origin и осиротил бы хранилище — счётчики сбросились бы у всех.
 */
public class MainActivity extends Activity {

    private WebView web;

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
        w.setWebViewClient(new WebViewClient());

        setContentView(w);
        applyInsetPadding(w);

        w.loadUrl("file:///android_asset/index.html");
        this.web = w;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerBackCallback();
        }
    }

    /**
     * Начиная с targetSdk 35 окно всегда edge-to-edge: содержимое рисуется под
     * системными панелями. Без этого шапка уехала бы под статусбар, а конец
     * списка — под панель навигации.
     */
    private void applyInsetPadding(WebView w) {
        w.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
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
