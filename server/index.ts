import http from 'http';
import { createApp } from './app';
import { connectDB } from './config/db';
import { env } from './config/env';
import { initSocketServer } from './services/socketService';

const app = createApp();
const server = http.createServer(app);
initSocketServer(server);

connectDB().then((connected) => {
  if (!connected) {
    console.error('[Server] Could not connect to MongoDB. Check MONGODB_URI or local mongod process.');
    process.exit(1);
  }
  server.listen(env.port, () => {
    console.log(`[Express] AI Livestock Backend Server running on http://localhost:${env.port}`);
  });
});

export default app;
