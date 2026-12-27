# GLOBORA Software Android shell

This Android project packages the hosted GLOBORA Office web experience in a native Android WebView container.

- Application ID: `com.globora.software`
- Initial route: `https://globora-zaxr.vercel.app/office`
- Requires internet access; this is not an offline native Office suite.
- File chooser support is included for web-based spreadsheet import workflows.
- The first CI artifact is a debug-signed APK for installation/testing.

The web deployment must be available at the configured URL for the app to load. Change `GLOBORA_WEB_URL` in `app/build.gradle.kts` if the production deployment URL changes.
