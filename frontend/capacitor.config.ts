import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.stguvenlik.app',
  appName: 'ST Güvenlik',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // In production APK, point to your server IP/domain
    // url: 'http://YOUR_SERVER_IP:3001',
    // cleartext: true,
  },
};

export default config;
