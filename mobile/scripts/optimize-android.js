const fs = require('fs');
const path = require('path');

const androidDir = path.join(process.cwd(), 'android');

// Detect the exact Kotlin version bundled with @react-native/gradle-plugin (e.g. 1.9.25 for RN 0.76.7)
let detectedKotlinVersion = '1.9.25';
const libsTomlPath = path.join(
  process.cwd(),
  'node_modules',
  '@react-native',
  'gradle-plugin',
  'gradle',
  'libs.versions.toml'
);
if (fs.existsSync(libsTomlPath)) {
  const toml = fs.readFileSync(libsTomlPath, 'utf8');
  const match = toml.match(/^kotlin\s*=\s*"([^"]+)"/m);
  if (match && match[1]) {
    detectedKotlinVersion = match[1].trim();
  }
}
console.log('Using React Native Kotlin version:', detectedKotlinVersion);

// 1. Configure gradle.properties (Matched Kotlin + Hermes + R8 ProGuard + Resource Shrinking + ARM-only ABIs)
const gradlePropsPath = path.join(androidDir, 'gradle.properties');
if (fs.existsSync(gradlePropsPath)) {
  let props = fs.readFileSync(gradlePropsPath, 'utf8');
  const setProp = (key, val) => {
    const re = new RegExp('^' + key.replace(/\./g, '\\.') + '=.*$', 'm');
    if (re.test(props)) {
      props = props.replace(re, `${key}=${val}`);
    } else {
      props += `\n${key}=${val}\n`;
    }
  };

  setProp('android.kotlinVersion', detectedKotlinVersion);
  setProp('reactNativeArchitectures', 'armeabi-v7a,arm64-v8a');
  setProp('hermesEnabled', 'true');
  setProp('android.enableProguardInReleaseBuilds', 'true');
  setProp('android.enableShrinkResourcesInReleaseBuilds', 'true');
  setProp('android.enablePngCrunchInReleaseBuilds', 'true');

  fs.writeFileSync(gradlePropsPath, props, 'utf8');
  console.log('Updated android/gradle.properties for compact release APK');
}

// 2. Ensure android/build.gradle fallback kotlinVersion also matches detectedKotlinVersion
const rootGradlePath = path.join(androidDir, 'build.gradle');
if (fs.existsSync(rootGradlePath)) {
  let gradle = fs.readFileSync(rootGradlePath, 'utf8');
  const updated = gradle.replace(
    /kotlinVersion\s*=\s*findProperty\('android\.kotlinVersion'\)\s*\?:\s*'[^']+'/,
    `kotlinVersion = findProperty('android.kotlinVersion') ?: '${detectedKotlinVersion}'`
  );
  if (updated !== gradle) {
    fs.writeFileSync(rootGradlePath, updated, 'utf8');
    console.log(`Aligned fallback kotlinVersion to ${detectedKotlinVersion} in android/build.gradle`);
  }
}

// 3. Enable ABI splits & resource shrinking in android/app/build.gradle for minimal APK size
const appGradlePath = path.join(androidDir, 'app', 'build.gradle');
if (fs.existsSync(appGradlePath)) {
  let appGradle = fs.readFileSync(appGradlePath, 'utf8');

  if (!appGradle.includes('shrinkResources') && appGradle.includes('minifyEnabled')) {
    appGradle = appGradle.replace(
      /(minifyEnabled\s+[^\n]+)/,
      '$1\n            shrinkResources (findProperty("android.enableShrinkResourcesInReleaseBuilds") ?: false).toBoolean()'
    );
    console.log('Enabled shrinkResources in release buildType');
  }

  if (!appGradle.includes('splits {')) {
    appGradle = appGradle.replace(
      /android\s*\{/,
      [
        'android {',
        '    splits {',
        '        abi {',
        '            reset()',
        '            enable true',
        '            universalApk false',
        '            include "arm64-v8a", "armeabi-v7a"',
        '        }',
        '    }',
      ].join('\n')
    );
    console.log('Enabled ABI splits (arm64-v8a & armeabi-v7a) to reduce APK size');
  }

  fs.writeFileSync(appGradlePath, appGradle, 'utf8');
}

// 4. Add safe ProGuard keep rules for React Native / Expo / OkHttp
const proguardPath = path.join(androidDir, 'app', 'proguard-rules.pro');
if (fs.existsSync(proguardPath)) {
  const pg = fs.readFileSync(proguardPath, 'utf8');
  const extraRules = [
    '',
    '# Keep Expo & React Native reflection classes',
    '-keep class expo.modules.** { *; }',
    '-keep class com.facebook.react.** { *; }',
    '-dontwarn okhttp3.**',
    '-dontwarn okio.**',
    '',
  ].join('\n');

  if (!pg.includes('expo.modules.**')) {
    fs.writeFileSync(proguardPath, pg + extraRules, 'utf8');
    console.log('Appended Expo/RN ProGuard keep rules');
  }
}
