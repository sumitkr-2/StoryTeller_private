// =====================================================
// StoryTeller - Database Connection Utility
// =====================================================

import mongoose from 'mongoose';
import config from '../config';

const connectDB = async (): Promise<void> => {
  try {
    const conn = await mongoose.connect(config.mongoUri);
    
    console.log(`
    ╔═══════════════════════════════════════════════════╗
    ║         MongoDB Connection Established             ║
    ╠═══════════════════════════════════════════════════╣
    ║  Host: ${conn.connection.host}
    ║  Database: ${conn.connection.name}
    ║  State: ${conn.connection.readyState === 1 ? 'Connected' : 'Disconnected'}
    ╚═══════════════════════════════════════════════════╝
    `);

    // Handle connection events
    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected. Attempting to reconnect...');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('MongoDB reconnected');
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('MongoDB connection closed through app termination');
      process.exit(0);
    });

  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error}`);
    process.exit(1);
  }
};

export default connectDB;

