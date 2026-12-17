import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { providerRelayPlugin } from './dev/providerRelay.ts'
import { restorationServicePlugin } from './dev/restorationService.ts'

export default defineConfig({
  plugins: [react(), providerRelayPlugin(), restorationServicePlugin()],
  server: {
    port: 5173,
    strictPort: true,
    headers: { 'Cache-Control': 'no-store' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    exclude: ['src-tauri/image-worker/tests/**', '**/node_modules/**', '**/.worktrees/**', '**/dist/**'],
  },
})
