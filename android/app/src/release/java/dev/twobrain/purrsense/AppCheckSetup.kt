package dev.twobrain.purrsense

import com.google.firebase.appcheck.AppCheckProviderFactory
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory

/**
 * Release builds: Play Integrity. The release signing key's SHA-256 has to be added to the Android
 * app in the Firebase console, and Play Integrity set up for apps installed outside Google Play.
 */
internal fun appCheckFactory(): AppCheckProviderFactory = PlayIntegrityAppCheckProviderFactory.getInstance()
