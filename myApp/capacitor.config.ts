import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.anurodh.hairmaxxing',
  appName: 'HairMaxxing',
  webDir: 'dist',
  android: {
    path: 'capacitor-android',
    allowMixedContent: true,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
