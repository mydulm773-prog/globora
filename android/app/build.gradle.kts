plugins {
    id("com.android.application")
}

android {
    namespace = "com.globora.software"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.globora.software"
        minSdk = 23
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("String", "GLOBORA_WEB_URL", "\"https://globora-zaxr.vercel.app/office\"")
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
