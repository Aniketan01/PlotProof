import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

export { createApp };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // In development the Vite proxy expects the API on 5000; hosts like Render/Railway set PORT in production.
  const port = process.argv.includes('--dev') ? 5000 : Number(process.env.PORT || 5000);
  createApp().listen(port, (err) => {
    if (err?.code === 'EADDRINUSE') {
      console.error(`PlotProof is already running (port ${port} is busy). Open http://localhost:5173, or close the other copy first with Ctrl + C in its window.`);
      process.exit(1);
    }
    if (err) throw err;
    console.log(`PlotProof API running on http://localhost:${port}`);
  });
}
