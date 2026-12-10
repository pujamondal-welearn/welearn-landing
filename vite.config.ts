import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mockApi } from './dev/mockApi.ts'
import { editMode } from './dev/editMode.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), mockApi(), editMode()],
})
