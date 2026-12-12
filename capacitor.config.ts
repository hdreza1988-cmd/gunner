import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.xenofall.game',
  appName: 'Xeno Survival',
  webDir: 'dist',

  plugins: {
    FirebaseAuthentication: {
      providers: ['google.com'],
      skipNativeAuth: true
    }
  }
};

export default config;
