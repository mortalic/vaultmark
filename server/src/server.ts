import express from 'express';
import { createServer } from 'http';
import { BookmarkDatabase } from './database';
import { authenticate } from './auth';
import { SyncController } from './controllers/sync';
import { log } from './utils';

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: process.env.MAX_UPLOAD_SIZE || '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Initialize database
const dbPath = process.env.DATABASE_PATH || '/data/database.sqlite';
const db = new BookmarkDatabase(dbPath);

// Initialize controllers
const syncController = new SyncController(db);

// Health check endpoint
app.get('/healthz', (req, res) => {
  log('Health check requested');
  res.status(200).json({ status: 'OK' });
});

// Authenticated endpoints
app.post('/api/sync', authenticate, syncController.syncPost.bind(syncController));
app.get('/api/sync', authenticate, syncController.syncGet.bind(syncController));

// Start server
const server = createServer(app);
server.listen(PORT, () => {
  log(`FergusonLlmBot server running on port ${PORT}`);
});

export { app, db };
