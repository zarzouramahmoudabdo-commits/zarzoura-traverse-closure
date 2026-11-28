package com.zarzoura.traverse;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FileIntentPlugin.class);
        super.onCreate(savedInstanceState);
        if (savedInstanceState == null) FileIntentPlugin.handle(this, getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        FileIntentPlugin.handle(this, intent);
    }
}
