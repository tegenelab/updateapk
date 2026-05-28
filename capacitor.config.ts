import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.madingo',
  appName: 'Ask Addis',
  webDir: 'dist',
  plugins: {
    extConfig: {},
    CapacitorUpdater: {
      appId: 'com.example.madingo',
      version: '0.0.0',
      autoUpdate: 'always',
      autoSplashscreen: true
    },
    SplashScreen: {
      launchAutoHide: false
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"]
    }
  },
  server: {
    androidScheme: 'https'
  }
};

export default config;
