import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { writeFile } from 'node:fs/promises'
import { generateContent } from './scripts/content.mjs'

export default defineConfig(({ isSsrBuild }) => ({
  appType: 'spa',
  // Some Windows environments deny direct writes from the native esbuild binary.
  optimizeDeps: process.platform === 'win32' ? {
    esbuildOptions: {
      plugins: [{
        name: 'windows-dependency-cache',
        setup(build) {
          if (!build.initialOptions.outdir || build.initialOptions.write === false) return
          build.initialOptions.write = false
          build.onEnd(async ({ outputFiles }) => {
            await Promise.all((outputFiles ?? []).map(file => writeFile(file.path, file.contents)))
          })
        },
      }],
    },
  } : {},
  plugins: [react(), tailwindcss(), {
    name: 'blog-content',
    configureServer(server) {
      const root = path.resolve('src/content')
      server.watcher.add(root)
      server.watcher.on('all', (_, file) => {
        if (file.startsWith(root + path.sep) && file.endsWith('.md')) {
          try {
            generateContent()
            server.ws.send({ type: 'full-reload' })
          } catch (error) {
            server.config.logger.error(String(error))
          }
        }
      })
    },
  }],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  build: {
    copyPublicDir: !isSsrBuild,
    emptyOutDir: true,
    rollupOptions: isSsrBuild ? {} : {
      output: { manualChunks: { react: ['react', 'react-dom/client', 'react-router-dom'] } },
    },
  },
  preview: { port: 4173 },
}))
