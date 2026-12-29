plugins {
    id("com.android.application")
}

android {
    namespace = "de.bobsbrain.pocketoverlay"
    compileSdk = 35

    defaultConfig {
        applicationId = "de.bobsbrain.pocketoverlay"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    androidResources {
        noCompress += listOf("json", "js")
    }
}

val syncWebAssets = tasks.register<Copy>("syncWebAssets") {
    from(rootProject.file("../app")) {
        include(
            "engine.js",
            "trainers.js",
            "play.js",
            "cards.js",
            "qr.js",
            "live.js",
            "cards.json",
            "texts.json",
            "weights.json",
            "gegner.json",
            "decks.json"
        )
    }
    into(file("src/main/assets/engine"))
}

tasks.named("preBuild") {
    dependsOn(syncWebAssets)
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.mlkit:text-recognition:16.0.1")
}
