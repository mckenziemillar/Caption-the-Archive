import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const server = 'http://localhost:3001';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true, // so phones on the same Wi-Fi can open it
    proxy: {
      '/api': server,
      '/photos': server,
      '/socket.io': { target: server, ws: true },
    },
  },
});
