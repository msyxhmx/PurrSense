package dev.twobrain.purrsense

import com.google.firebase.appcheck.AppCheckProviderFactory
import com.google.firebase.appcheck.debug.DebugAppCheckProviderFactory

/**
 * Debug builds: the debug provider. The debug secret is printed in logcat once; register it in
 * Firebase console > App Check > Manage debug tokens. Tokens never go in the repo.
 */
internal fun appCheckFactory(): AppCheckProviderFactory = DebugAppCheckProviderFactory.getInstance()
