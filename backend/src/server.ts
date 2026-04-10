// =====================================================
// StoryTeller - Backend Server Entry Point
// =====================================================

import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { Server as SocketServer } from 'socket.io';

import config from './config';
import routes from './routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { initializeSocket } from './socket';

const app = express();
const server = http.createServer(app);

// Initialize Socket.io
const io = new SocketServer(server, {
  cors: {
    origin: config.frontendUrl,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Make io accessible to routes
app.set('io', io);

// Middleware
app.use(helmet());
app.use(cors({
  origin: config.frontendUrl,
  credentials: true,
}));
app.use(compression());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  message: {
    success: false,
    message: 'Too many requests, please try again later.',
  },
});
app.use('/api/', limiter);

// Static files
app.use('/uploads', express.static(config.upload.uploadDir));

// API Routes
app.use('/api', routes);

// Health check
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'StoryTeller API is running',
    timestamp: new Date().toISOString(),
    environment: config.env,
  });
});

// Error handlers
app.use(notFoundHandler);
app.use(errorHandler);

// Initialize Socket.io handlers
initializeSocket(io);

// Database connection
const connectDB = async () => {
  try {
    await mongoose.connect(config.mongoUri);
    console.log(`✅ MongoDB connected successfully`);
  } catch (error) {
    console.error(`❌ MongoDB connection error: ${error}`);
    process.exit(1);
  }
};

// Start server
const startServer = async () => {
  await connectDB();

  server.listen(config.port, () => {
    console.log(`
    🚀 StoryTeller Backend Server
    ============================
    🌐 Environment: ${config.env}
    🔗 Server running at: ${config.backendUrl}
    📡 Socket.io running at: ${config.backendUrl}
    🗄️  Database: ${config.mongoUri}
    ============================
    `);
  });
};

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: Error) => {
  console.error('Unhandled Rejection:', reason);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    mongoose.connection.close(false, () => {
      console.log('Database connection closed');
      process.exit(0);
    });
  });
});

startServer();

export default app;

