# PoliLedger

An [Expo](https://expo.dev) project (Expo Router, NativeWind, React Native) created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Running on an Android Virtual Device (Android Studio)

These steps are for Windows. For macOS/Linux, see Expo's [Android Studio emulator guide](https://docs.expo.dev/workflow/android-studio-emulator/).

### 1. One-time setup

1. **Install [Node.js](https://nodejs.org/) (LTS)** and confirm with `node --version`.
2. **Install [Android Studio](https://developer.android.com/studio).** In the setup wizard, choose the **Standard** install type and make sure **Android Studio** and **Android Virtual Device** are selected. Accept all licenses.
3. **Install the SDK components.** In Android Studio, open **Settings** > **Languages & Frameworks** > **Android SDK**:
   - **SDK Platforms** tab: under **Android 16 (Baklava)**, select **Android SDK Platform 36** and **Sources for Android 36**.
   - **SDK Tools** tab: make sure **Android SDK Build-Tools** and **Android Emulator** are installed.
4. **Install a JDK** if you don't have one (needed for development builds). With Chocolatey:

   ```powershell
   choco install -y microsoft-openjdk17
   ```

5. **Set `ANDROID_HOME`.** Open the Start menu, search for **Edit environment variables for your account**, and under *User variables* click **New**:
   - Name: `ANDROID_HOME`
   - Value: your SDK location, by default `%LOCALAPPDATA%\Android\Sdk` (shown as *Android SDK Location* on the Android SDK settings page)
6. **Add `platform-tools` to `Path`.** In the same dialog, select **Path** > **Edit** > **New** and add:

   ```
   %LOCALAPPDATA%\Android\Sdk\platform-tools
   ```

7. **Restart your terminal / VS Code**, then verify:

   ```powershell
   adb --version
   ```

### 2. Create an Android Virtual Device

1. In Android Studio, open **More Actions** > **Virtual Device Manager** (or **Tools** > **Device Manager** inside a project).
2. Click **Create virtual device** and pick a hardware profile (a recent Pixel is a good default).
3. Select a system image (download it if prompted) and click **Finish**.
4. Press the **Play** button next to the device to boot it. Wait until the Android home screen appears.

### 3. Run the app

From the project root, with the emulator already running:

```bash
npm install
npm run android
```

`npm run android` runs `expo start --android`, which starts the Metro bundler, installs Expo Go on the emulator if needed, and opens the app. Alternatively, run `npm start` and press `a` in the terminal to open on Android.

Edit files in the **app** directory and the emulator will reload automatically ([file-based routing](https://docs.expo.dev/router/introduction)).

### Troubleshooting

- **`adb` is not recognized:** `platform-tools` isn't on your `Path`, or the terminal wasn't restarted after editing it.
- **"No Android connected device found" / Expo can't find the emulator:** boot the AVD first and confirm it shows up in `adb devices`.
- **Emulator is very slow or won't start:** enable hardware virtualization (Intel VT-x / AMD-V) in BIOS and turn on **Windows Hypervisor Platform** in *Windows Features*.
- **App is stuck on the loading screen or can't reach Metro:** stop the server and run `npx expo start --clear`.
- **A native module isn't supported in Expo Go:** build a [development build](https://docs.expo.dev/develop/development-builds/introduction/) instead with `npx expo run:android` (requires the JDK and `ANDROID_HOME` from the setup above).

## Other scripts

| Command             | Description                                   |
| ------------------- | --------------------------------------------- |
| `npm start`         | Start the Expo dev server                     |
| `npm run web`       | Start the app in the browser                  |
| `npm run ios`       | Start on an iOS simulator (macOS only)        |
| `npm run lint`      | Lint with `expo lint`                         |
| `npm run reset-project` | Move starter code to **app-example** and create a blank **app** directory |

## Learn more

- [Expo documentation](https://docs.expo.dev/)
- [Android Studio emulator setup](https://docs.expo.dev/workflow/android-studio-emulator/)
- [Development builds](https://docs.expo.dev/develop/development-builds/introduction/)
