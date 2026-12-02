import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Без Docker Django на 127.0.0.1:8000, в docker compose — http://backend:8000 (имя сервиса).
// changeOrigin: false — Django должен видеть Host браузера (localhost:5173), иначе CSRF-проверка Origin
// падает «Origin checking failed». Короткая запись '/api': url в Vite включает changeOrigin: true.
const api = { target: process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:8000', changeOrigin: false }

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // В контейнере с папкой из Windows изменения файлов видно только опросом.
    watch: process.env.VITE_POLLING ? { usePolling: true, interval: 300 } : undefined,
    // Фронт ходит в Django через прокси — cookie и CSRF работают как на одном домене.
    // /admin — это наша React-админка, Django-админка живёт на /django-admin.
    proxy: { '/api': api, '/django-admin': api, '/static': api, '/media': api, '/accounts': api },
  },
})
