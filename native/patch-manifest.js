// adds "Open with" / "Share to" support for any file (SDR, CSV, ...) to the generated AndroidManifest
const fs = require('fs'), f = 'android/app/src/main/AndroidManifest.xml';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('FILE_INTENT')) { console.log('manifest already patched'); process.exit(0); }
const add = `
            <!-- FILE_INTENT -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="content" />
                <data android:scheme="file" />
                <data android:mimeType="*/*" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="*/*" />
            </intent-filter>
        `;
if (!s.includes('</activity>')) { console.error('NO_ACTIVITY_TAG'); process.exit(1); }
s = s.replace('</activity>', add + '</activity>');
fs.writeFileSync(f, s); console.log('MANIFEST_PATCHED');
