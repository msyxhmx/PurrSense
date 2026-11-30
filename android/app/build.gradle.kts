plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

// Without google-services.json the app still builds and runs in sample mode (see AppMode).
if (file("google-services.json").exists()) apply(plugin = "com.google.gms.google-services")

/**
 * Release signing from a local keystore that is never committed. Pass the four values as Gradle
 * properties (~/.gradle/gradle.properties or -P) or environment variables:
 *   PURRSENSE_KEYSTORE, PURRSENSE_KEYSTORE_PASSWORD, PURRSENSE_KEY_ALIAS, PURRSENSE_KEY_PASSWORD
 * Without them, assembleRelease still builds, unsigned.
 */
fun secret(name: String): String? = (findProperty(name) as String?) ?: System.getenv(name)
val releaseKeystore = secret("PURRSENSE_KEYSTORE")

android {
    namespace = "dev.twobrain.purrsense"
    compileSdk = 36

    defaultConfig {
        applicationId = "dev.twobrain.purrsense"
        minSdk = 26 // firebase-ai-ondevice requires API 26+
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    signingConfigs {
        if (releaseKeystore != null) create("release") {
            storeFile = file(releaseKeystore)
            storePassword = secret("PURRSENSE_KEYSTORE_PASSWORD")
            keyAlias = secret("PURRSENSE_KEY_ALIAS")
            keyPassword = secret("PURRSENSE_KEY_PASSWORD")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (releaseKeystore != null) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    androidResources {
        // MediaPipe memory-maps the model from assets, which needs it stored uncompressed.
        noCompress += "tflite"
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

dependencies {
    // Firebase BoM manages every Firebase version except firebase-ai-ondevice (not in the BoM).
    // BoM 35.2.0 includes firebase-ai 18.2.0 and firebase-appcheck(-debug) 20.1.0.
    implementation(platform("com.google.firebase:firebase-bom:35.2.0"))
    implementation("com.google.firebase:firebase-auth")
    implementation("com.google.firebase:firebase-firestore")
    implementation("com.google.firebase:firebase-config")
    implementation("com.google.firebase:firebase-appcheck")
    // App Check provider by build type (src/debug and src/release AppCheckSetup.kt):
    // debug builds use debug tokens, release builds use Play Integrity.
    debugImplementation("com.google.firebase:firebase-appcheck-debug")
    releaseImplementation("com.google.firebase:firebase-appcheck-playintegrity")

    // Firebase AI Logic + hybrid on-device (Gemini Nano via ML Kit Prompt API).
    // firebase-ai-ondevice is NOT in the BoM; versions per firebase.google.com/docs/ai-logic/hybrid/android
    implementation("com.google.firebase:firebase-ai")
    implementation("com.google.firebase:firebase-ai-ondevice:16.0.0-beta08")

    // On-device image embeddings for recognising which cat is in the photo (model in assets/).
    implementation("com.google.mediapipe:tasks-vision:0.10.35")

    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.10.2")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.9.0")

    // Compose
    implementation(platform("androidx.compose:compose-bom:2025.10.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")
    implementation("androidx.activity:activity-compose:1.11.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.4")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")
    implementation("androidx.core:core-ktx:1.17.0")

    testImplementation("junit:junit:4.13.2")
}
