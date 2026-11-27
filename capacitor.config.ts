import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nitroarcade.racing',
  appName: 'GP Legacy',
  webDir: 'dist',
  backgroundColor: '#020617',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#020617',
    webContentsDebuggingEnabled: false,
  },
};

export default config;
