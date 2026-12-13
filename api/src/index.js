import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { pathToFileURL } from 'node:url';
import productsRouter from './routes/products.js';
import savedRouter from './routes/saved.js';
import preferencesRouter from './routes/preferences.js';
import bucketsRouter from './routes/buckets.js';
import { optionalAuth } from './middleware/auth.js';

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(optionalAuth);

// Routes
app.get('/', (req, res) => {
  res.json({ message: 'Cartwise API' });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// API routes
app.use('/api/products', productsRouter);
app.use('/api/saved', savedRouter);
app.use('/api/preferences', preferencesRouter);
app.use('/api/buckets', bucketsRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

// Only start a listener when run directly (not when imported by Lambda/tests)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`API available at http://localhost:${PORT}/api`);
  });
}

export default app;
