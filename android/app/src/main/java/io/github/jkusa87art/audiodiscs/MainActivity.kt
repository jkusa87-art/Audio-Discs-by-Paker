package io.github.jkusa87art.audiodiscs

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.DocumentsContract
import android.provider.MediaStore
import android.util.Base64
import android.view.KeyEvent
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.io.FileOutputStream
import java.io.OutputStream
import java.util.Locale

/**
 * Audio i Płyty by Paker – Android.
 * Interfejs to wspólny kod z folderu shared/ (WebView). Telefon nie ma napędu płyt, więc działa:
 * konwersja audio (ffmpeg.wasm, na telefonie, bez wysyłania plików) i projektant nadruków i okładek.
 * GPL-3.0, (C) 2026 PakerSoft (pakersoft.com)
 */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private var printWeb: WebView? = null
    private var texts: Context? = null
    private var chooser: ValueCallback<Array<Uri>>? = null
    private val saves = HashMap<String, Pair<OutputStream, String>>()
    private var seq = 0

    private companion object {
        const val HOST = "appassets.androidplatform.net"
        const val PICK = 41
        const val FOLDER = "Audio i Płyty"
        val OK_SCHEME = Regex("^(https?|mailto):", RegexOption.IGNORE_CASE)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val dark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val bar = Color.parseColor(if (dark) "#141B2A" else "#FFFFFF")
        window.statusBarColor = bar
        window.navigationBarColor = bar
        @Suppress("DEPRECATION")
        if (!dark && Build.VERSION.SDK_INT >= 26) window.decorView.systemUiVisibility = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR

        web = WebView(this)
        web.setBackgroundColor(Color.parseColor(if (dark) "#0B101B" else "#F6F7FA"))
        setContentView(PakerEdge.wrap(this, web))

        val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.allowFileAccess = false
        s.allowContentAccess = true
        s.userAgentString = s.userAgentString + " AudioDiscsByPaker"

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? = loader.shouldInterceptRequest(request.url)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == HOST) return false
                // instrukcja „Jak to działa” w ramce wewnątrz okna programu
                if (!request.isForMainFrame && request.url.scheme == "https" && request.url.host == "pakersoft.com") return false
                openExternal(request.url.toString()); return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            // <input type="file"> – wybór plików audio i zdjęć z telefonu
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                chooser?.onReceiveValue(null)
                chooser = callback
                val accept = params.acceptTypes.joinToString(",")
                val i = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                i.type = if (accept.contains("image")) "image/*" else "*/*"
                if (!accept.contains("image")) i.putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("audio/*", "video/*", "application/octet-stream"))
                if (params.mode == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                return try { startActivityForResult(Intent.createChooser(i, null), PICK); true } catch (e: ActivityNotFoundException) { chooser = null; false }
            }
        }
        web.addJavascriptInterface(Bridge(), "PakerAndroid")
        web.addJavascriptInterface(PakerFolder.Js(this), "PakerFolderAndroid")
        web.loadUrl("https://$HOST/assets/index.html")
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == PICK) {
            val cb = chooser; chooser = null
            if (cb == null) return
            if (resultCode != RESULT_OK || data == null) { cb.onReceiveValue(null); return }
            val list = ArrayList<Uri>()
            val clip = data.clipData
            if (clip != null) for (k in 0 until clip.itemCount) list.add(clip.getItemAt(k).uri)
            else data.data?.let { list.add(it) }
            cb.onReceiveValue(list.toTypedArray())
            return
        }
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
    }

    private fun openExternal(url: String) {
        if (!OK_SCHEME.containsMatchIn(url)) return
        try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (e: ActivityNotFoundException) { toast(tr(R.string.no_app)) }
    }

    /** Nowy plik w Pobrane/Paker/Audio i Płyty albo w wybranym folderze (Android 10+: MediaStore, starsze: folder programu). */
    private fun createOutput(name: String, mime: String): Pair<OutputStream, String>? {
        return try {
            val tree = PakerFolder.chosen(this)
            if (tree != null) {
                val at = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
                val u = DocumentsContract.createDocument(contentResolver, at, mime.ifBlank { "application/octet-stream" }, name) ?: return null
                Pair(contentResolver.openOutputStream(u) ?: return null, PakerFolder.label(this) + "/" + name)
            } else if (Build.VERSION.SDK_INT >= 29) {
                val v = ContentValues()
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime.ifBlank { "application/octet-stream" })
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, PakerFolder.relative(this))
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: return null
                val os = contentResolver.openOutputStream(uri) ?: return null
                Pair(os, PakerFolder.relative(this) + "/" + name)
            } else {
                val dir = File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), FOLDER)
                dir.mkdirs()
                val f = File(dir, name)
                Pair(FileOutputStream(f), f.absolutePath)
            }
        } catch (e: Exception) { null }
    }

    override fun onDestroy() {
        for ((_, p) in saves) try { p.first.close() } catch (e: Exception) { }
        web.removeJavascriptInterface("PakerAndroid"); web.destroy()
        super.onDestroy()
    }

    /* Wstecz: najpierw zamyka okna w programie, potem kończy program. */
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode == KeyEvent.KEYCODE_BACK || event.keyCode == KeyEvent.KEYCODE_ESCAPE) {
            if (event.action == KeyEvent.ACTION_UP) {
                web.evaluateJavascript("window.PakerBack?PakerBack():'none'") { r -> if (r == null || r == "\"none\"" || r == "null") finish() }
            }
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    private fun tr(id: Int): String = (texts ?: this).getString(id)
    private fun toast(msg: String) = runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_LONG).show() }

    /** Most JS → Android (window.PakerAndroid). */
    inner class Bridge {
        /** „Aktualizuj” przy nowej wersji: Menedżer aplikacji Paker instaluje sam; bez niego program otwiera plik z wydania. */
        @JavascriptInterface fun openManager(): Boolean {
            val p = "io.github.jkusa87art.pakermenedzer"; val i = packageManager.getLaunchIntentForPackage(p) ?: packageManager.getLeanbackLaunchIntentForPackage(p) ?: return false
            runOnUiThread { try { startActivity(i) } catch (e: android.content.ActivityNotFoundException) { } }; return true
        }
        @JavascriptInterface fun version(): String = try { packageManager.getPackageInfo(packageName, 0).versionName ?: "" } catch (e: Exception) { "" }
        @JavascriptInterface fun setLang(code: String) {
            val cfg = Configuration(resources.configuration); cfg.setLocale(Locale.forLanguageTag(code)); texts = createConfigurationContext(cfg)
        }
        @JavascriptInterface fun openUrl(url: String) = runOnUiThread { openExternal(url) }

        /* zapis pliku kawałkami (duże pliki audio nie mieszczą się w jednym wywołaniu) */
        @JavascriptInterface fun saveBegin(name: String, mime: String): String {
            val clean = name.replace(Regex("[\\\\/:*?\"<>|]+"), " ").trim().ifBlank { "plik" }
            val out = createOutput(clean, mime) ?: return ""
            val id = "s" + (++seq)
            synchronized(saves) { saves[id] = out }
            return id
        }
        @JavascriptInterface fun saveChunk(id: String, b64: String): Boolean {
            val p = synchronized(saves) { saves[id] } ?: return false
            return try { p.first.write(Base64.decode(b64, Base64.DEFAULT)); true } catch (e: Exception) { false }
        }
        @JavascriptInterface fun saveEnd(id: String): String {
            val p = synchronized(saves) { saves.remove(id) } ?: return ""
            return try { p.first.flush(); p.first.close(); toast(tr(R.string.saved).format(PakerFolder.label(this@MainActivity))); p.second } catch (e: Exception) { "" }
        }

        /* drukowanie nadruków i okładek przez systemową usługę druku (także zapis do PDF) */
        @JavascriptInterface fun print(html: String, title: String) = runOnUiThread {
            val w = WebView(this@MainActivity)
            printWeb = w
            w.webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    val pm = getSystemService(Context.PRINT_SERVICE) as PrintManager
                    val name = title.ifBlank { getString(R.string.app_name) }
                    pm.print(name, view.createPrintDocumentAdapter(name), PrintAttributes.Builder().build())
                }
            }
            w.loadDataWithBaseURL("https://$HOST/", html, "text/html", "utf-8", null)
        }
    }
}
