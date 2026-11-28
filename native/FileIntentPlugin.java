package com.zarzoura.traverse;

import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

@CapacitorPlugin(name = "FileIntent")
public class FileIntentPlugin extends Plugin {
    private static JSObject pending = null;
    private static FileIntentPlugin instance = null;

    @Override
    public void load() {
        instance = this;
    }

    public static void handle(Context ctx, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        Uri uri = null;
        if (Intent.ACTION_VIEW.equals(action)) {
            uri = intent.getData();
        } else if (Intent.ACTION_SEND.equals(action)) {
            uri = (Uri) intent.getParcelableExtra(Intent.EXTRA_STREAM);
        }
        if (uri == null) return;
        try {
            String name = uri.getLastPathSegment();
            Cursor c = ctx.getContentResolver().query(uri, null, null, null, null);
            if (c != null) {
                try {
                    if (c.moveToFirst()) {
                        int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                        if (i >= 0) name = c.getString(i);
                    }
                } finally {
                    c.close();
                }
            }
            InputStream in = ctx.getContentResolver().openInputStream(uri);
            if (in == null) return;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            long total = 0;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                total += n;
                if (total > 20L * 1024 * 1024) break;
            }
            in.close();
            JSObject o = new JSObject();
            o.put("name", name);
            o.put("text", out.toString("UTF-8"));
            pending = o;
            if (instance != null) instance.notifyListeners("fileReceived", o);
        } catch (Exception e) {
            // ignore unreadable files
        }
    }

    @PluginMethod
    public void getPending(PluginCall call) {
        JSObject r = pending != null ? pending : new JSObject();
        pending = null;
        call.resolve(r);
    }
}
