package org.everydaystudio.shell;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.widget.Toast;
import android.os.*;
import android.view.*;
import android.webkit.*;
import java.io.*;
import android.widget.FrameLayout;

public final class MainActivity extends Activity {
    private static final String SITE="https://appassets.androidplatform.net/";
    private WebView view;
    private ValueCallback<Uri[]> pending;
    private byte[] output;
    private boolean online;

    @Override @SuppressLint("SetJavaScriptEnabled")
    public void onCreate(Bundle state){
        super.onCreate(state);
        view=new WebView(this);
        view.setBackgroundColor(Color.rgb(245,246,242));
        FrameLayout frame=new FrameLayout(this);
        frame.addView(view);
        Window window=getWindow();
        window.setStatusBarColor(Color.rgb(245,246,242));
        window.setNavigationBarColor(Color.WHITE);
        window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if(Build.VERSION.SDK_INT>=35) {
            window.setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,in)->{
                android.graphics.Insets pad=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(pad.left,pad.top,pad.right,pad.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebSettings w=view.getSettings();
        w.setJavaScriptEnabled(true);
        w.setDomStorageEnabled(true);
        online = checkSelfPermission("android.permission.INTERNET")==android.content.pm.PackageManager.PERMISSION_GRANTED;
        w.setBlockNetworkLoads(!online);
        w.setAllowFileAccess(false);
        w.setAllowContentAccess(false);
        w.setSaveFormData(false);
        w.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        view.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        view.addJavascriptInterface(new Exporter(),"LocalExport");
        view.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params){
                if(pending!=null) pending.onReceiveValue(null);
                pending=cb;
                Intent picker=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try {startActivityForResult(picker,1);}
                catch(Exception ex){pending=null;cb.onReceiveValue(null);}
                return true;
            }
        });
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                Uri u=req.getUrl();
                if(u.toString().startsWith(SITE))return false;
                if(req.hasGesture() && req.isForMainFrame() && "https".equals(u.getScheme())){
                    try {startActivity(new Intent(Intent.ACTION_VIEW,u));}
                    catch(Exception e){message("无法打开外部链接");}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                Uri uri=req.getUrl();
                if(uri.toString().startsWith(SITE)){
                    String name=uri.getPath().substring(1);
                    if(name.isEmpty())name="index.html";
                    if(!name.contains("..") && name.matches("[A-Za-z0-9_./-]+")){
                        String mime=switch(name.substring(name.lastIndexOf('.')+1)){
                            case "js","mjs" -> "text/javascript";
                            case "html" -> "text/html";
                            case "css" -> "text/css";
                            case "svg" -> "image/svg+xml";
                            case "png" -> "image/png";
                            case "wasm" -> "application/wasm";
                            case "json" -> "application/json";
                            default -> "application/octet-stream";
                        };
                        try{
                            return new WebResourceResponse(mime,mime.startsWith("text/")?"UTF-8":null,getAssets().open(name));
                        }catch(IOException ignored){}
                    }
                } else if(online && !req.isForMainFrame() && "https".equals(uri.getScheme()))return null;
                return new WebResourceResponse("text/plain","UTF-8",404,"Unavailable",null,null);
            }
            @Override public void onPageFinished(WebView v,String url){
                if(url.startsWith(SITE))v.evaluateJavascript("""
                    (()=>{
                      if(window.exportReady)return;
                      window.exportReady=true;
                      const original=HTMLAnchorElement.prototype.click;
                      HTMLAnchorElement.prototype.click=async function(){
                        if(!this.download||!this.href.startsWith('blob:'))return original.call(this);
                        try{
                          const object=await (await fetch(this.href)).blob();
                          if(object.size>24000000)throw Error();
                          const reader=new FileReader();
                          reader.onload=()=>LocalExport.save(this.download,reader.result.split(',')[1]);
                          reader.readAsDataURL(object);
                        }catch{alert('导出失败，请检查大小（最多 24 MB）')}
                      };
                    })()
                    """,null);
            }
        });
        setContentView(frame);
        view.loadUrl(SITE+"index.html");
    }
    private void message(String msg){Toast.makeText(this,msg,Toast.LENGTH_SHORT).show();}
    final class Exporter {
        @JavascriptInterface public void save(String name,String encoded){
            if(encoded==null || name==null || encoded.length()>32000000)return;
            runOnUiThread(()->{
                if(output!=null||view.getUrl()==null||!view.getUrl().startsWith(SITE))return;
                try{
                    output=Base64.decode(encoded,Base64.DEFAULT);
                    Intent doc=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,name.replaceAll("[^\\p{L}\\p{N}_. -]","_"));
                    startActivityForResult(doc,2);
                }catch(Exception e){output=null;message("无法打开保存窗口");}
            });
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent intent){
        super.onActivityResult(code,result,intent);
        Uri u=result==RESULT_OK && intent!=null?intent.getData():null;
        if(code==1 && pending!=null){
            Uri[] files=u==null?null:new Uri[]{u};
            if(result==RESULT_OK && intent!=null && intent.getClipData()!=null){
                files=new Uri[intent.getClipData().getItemCount()];
                for(int i=0;i<files.length;i++)files[i]=intent.getClipData().getItemAt(i).getUri();
            }
            pending.onReceiveValue(files);pending=null;
        }
        if(code==2 && output!=null){
            byte[] data=output;
            output=null;
            if(u!=null)new Thread(()->{
                try(OutputStream os=getContentResolver().openOutputStream(u,"wt")){
                    os.write(data);
                    runOnUiThread(()->message("已导出"));
                }catch(Exception e){runOnUiThread(()->message("导出失败"));}
            }).start();
        }
    }
    @Override public void onBackPressed(){
        view.evaluateJavascript("(()=>{if(window.radarBack?.())return true;const d=document.querySelector('dialog[open]');if(d){d.close();return true}return false})()",v->{
            if(!"true".equals(v)){if(view.canGoBack())view.goBack();else finish();}
        });
    }
    @Override protected void onDestroy(){
        view.destroy();
        super.onDestroy();
    }
}
