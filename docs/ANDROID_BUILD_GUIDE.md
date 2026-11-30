# Android APK & AAB Build Guide
## Project: Shree Krishna Gas Agency

This guide provides instructions to build the release Android application package for Shree Krishna Gas Agency.

---

## 1. Prerequisites
- **Node.js**: v20 or v22
- **Java Development Kit (JDK)**: JDK 17 (recommended for React Native 0.76+)
- **Android SDK / Android Studio**
- **Expo CLI**: `npx expo` or `npm install -g eas-cli`

---

## 2. Application Identity & Permissions
Configured in `mobile/app.json`:
- **App Name**: `Shree Krishna Gas Agency`
- **Package Name**: `com.shreekrishnagas.agency`
- **Permissions**:
  - `android.permission.CAMERA` (Capture KYC documents and customer photographs)
  - `android.permission.READ_EXTERNAL_STORAGE` (Pick images and PDFs from gallery)
  - `android.permission.WRITE_EXTERNAL_STORAGE` (Download documents)
  - `android.permission.INTERNET` (API and S3 communication)

---

## 3. Building Standalone Android APK Locally

1. Navigate to the mobile folder:
   ```bash
   cd c:\projects\shree-krishna-gas-agency\mobile
   ```

2. Generate native Android project:
   ```bash
   npx expo prebuild --platform android
   ```

3. Build the release APK:
   ```bash
   cd android
   ./gradlew assembleRelease
   ```
   (On Windows Command Prompt / PowerShell):
   ```powershell
   .\gradlew.bat assembleRelease
   ```

4. The compiled APK will be located at:
   `mobile/android/app/build/outputs/apk/release/app-release.apk`

---

## 4. Cloud Build via Expo EAS (Recommended for Instant Distribution)

1. Install EAS CLI:
   ```bash
   npm install -g eas-cli
   ```

2. Log in to Expo account:
   ```bash
   eas login
   ```

3. Configure build profiles (`eas.json`):
   ```json
   {
     "cli": {
       "version": ">= 12.0.0"
     },
     "build": {
       "production": {
         "android": {
           "buildType": "apk"
         }
       },
       "playstore": {
         "android": {
           "buildType": "app-bundle"
         }
       }
     }
   }
   ```

4. Trigger cloud build for direct APK:
   ```bash
   eas build -p android --profile production
   ```
   Upon completion, EAS provides a direct download link to install the `.apk` on the agency owner's Android phone.
