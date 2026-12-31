import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    // Gives the tests a simulated browser page to render into.
    environment: 'jsdom',
  },
})
