import { createReadStream, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Serves MediaPipe's WASM runtime from the installed package at /mediapipe/wasm, and copies it into the build. */
function mediapipeWasm(): Plugin {
  const dir = resolve(__dirname, 'node_modules/@mediapipe/tasks-vision/wasm')
  const route = '/mediapipe/wasm/'
  return {
    name: 'mediapipe-wasm',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? ''
        if (!url.startsWith(route)) return next()
        const name = url.slice(route.length)
        if (!readdirSync(dir).includes(name)) return next()
        res.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript')
        createReadStream(resolve(dir, name)).pipe(res)
      })
    },
    generateBundle() {
      for (const name of readdirSync(dir)) {
        this.emitFile({ type: 'asset', fileName: 'mediapipe/wasm/' + name, source: readFileSync(resolve(dir, name)) })
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), mediapipeWasm()],
  build: { chunkSizeWarningLimit: 800 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
