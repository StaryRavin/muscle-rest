package rest.muscle.app;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Тонкая WebView-обёртка над статическим прототипом из ../../../web.
 * Файлы веб-приложения кладутся в assets/ и грузятся с file:///android_asset/index.html.
 */
public class MainActivity extends Activity {

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WebView w = new WebView(this);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        // SVG-оверлеи мышц грузятся из соседних file:// файлов внутри inline <svg>
        s.setAllowFileAccessFromFileURLs(true);
        w.setWebViewClient(new WebViewClient());

        setContentView(w);
        w.loadUrl("file:///android_asset/index.html");

        this.web = w;
    }

    @Override
    public void onBackPressed() {
        WebView w = this.web;
        if (w != null && w.canGoBack()) {
            w.goBack();
            return;
        }
        super.onBackPressed();
    }
}
