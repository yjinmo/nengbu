import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' : Capacitor(안드로이드·iOS) 안에서 파일 경로로 열어도 동작하도록
export default defineConfig({
  base: './',
  plugins: [react()],
});
