package se.thereminen.app;

import android.os.Build;
import android.os.Bundle;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Not an npm-published plugin, so `cap sync` never registers it for us —
        // it has to be registered by hand, and (per Capacitor's own convention)
        // before super.onCreate() so it's available as soon as the bridge is.
        registerPlugin(LiveUpdatePlugin.class);
        registerPlugin(AppLinksPlugin.class);
        registerPlugin(DeviceFilesPlugin.class);
        registerPlugin(RoamingBodyPlugin.class);
        // Picks which web bundle the Bridge is about to serve (a downloaded live update, or the
        // one inside the APK) — must run before super.onCreate() starts the Bridge. See
        // CAPACITOR_APP.md's "Live updates".
        LiveUpdateStore.prepareForLaunch(this);
        super.onCreate(savedInstanceState);
        hideSystemBars();
    }

    // Fullscreen (immersive): the status bar and the navigation bar (buttons or gesture handle)
    // stay hidden. A swipe from the edge shows them for a moment, and they hide again by
    // themselves. Re-applied whenever the window gets focus back (after a dialog, the share sheet,
    // a file picker or the notification shade), since the system can
    // bring them back then.
    private void hideSystemBars() {
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            // Draw under a notch / camera cutout too, like a video player.
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }

    @Override
    public void onResume() {
        super.onResume();
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }
}
