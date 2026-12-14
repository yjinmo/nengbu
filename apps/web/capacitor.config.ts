import type { CapacitorConfig } from '@capacitor/cli';

// 안드로이드·iOS 앱으로 감쌀 때 사용 (README 참고)
const config: CapacitorConfig = {
  appId: 'com.nengbu.app',
  appName: '냉장고를 부탁해',
  webDir: 'dist',
};

export default config;
