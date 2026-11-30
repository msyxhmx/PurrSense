import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // The photo-match model is the one Android ships (android/app/src/main/assets), imported with ?url.
  assetsInclude: ['**/*.tflite'],
  server: { fs: { allow: ['..'] } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
