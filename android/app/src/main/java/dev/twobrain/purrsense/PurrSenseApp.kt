package dev.twobrain.purrsense

import android.app.Application
import com.google.firebase.FirebaseApp
import com.google.firebase.appcheck.FirebaseAppCheck

class PurrSenseApp : Application() {
    override fun onCreate() {
        super.onCreate()
        // Null when the build has no google-services.json: the app then runs on sample data.
        val app = FirebaseApp.initializeApp(this)
        AppMode.firebaseReady = app != null
        // Firebase AI Logic requires App Check: debug provider in debug builds, Play Integrity in release.
        if (app != null) FirebaseAppCheck.getInstance().installAppCheckProviderFactory(appCheckFactory())
    }
}

/** Whether Firebase can start. Without it, PurrSense shows sample cats and canned results. */
object AppMode {
    @Volatile var firebaseReady = false
}
