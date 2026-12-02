import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.globora.app',
  appName: 'GLOBORA',
  webDir: 'www',
  server: {
    url: 'https://globora-zaxr.vercel.app',
    cleartext: false,
    allowNavigation: [
      'globora-zaxr.vercel.app'
    ]
  }
};

export default config;
