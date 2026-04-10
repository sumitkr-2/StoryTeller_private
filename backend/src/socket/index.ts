// =====================================================
// StoryTeller - Socket.io Setup
// =====================================================

import { Server as SocketServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import config from '../config';
import User from '../models/User';

// User connection tracking
const connectedUsers = new Map<string, { socketId: string; username: string }>();

// =====================================================
// Initialize Socket.io
// =====================================================
export const initializeSocket = (io: SocketServer): void => {
  // Authentication middleware
  io.use(async (socket: any, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.query.token;
      
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, config.jwt.secret) as {
        userId: string;
        email: string;
        role: string;
      };

      socket.userId = decoded.userId;
      socket.userRole = decoded.role;
      
      next();
    } catch (error) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: any) => {
    const userId = socket.userId;
    
    console.log(`🔌 User connected: ${userId}`);
    
    // Track connected user
    connectedUsers.set(userId, {
      socketId: socket.id,
      username: socket.username || 'User',
    });

    // Join user's personal room
    socket.join(`user:${userId}`);

    // =====================================================
    // Connection Events
    // =====================================================
    
    // User goes online
    socket.on('user:online', async () => {
      try {
        await User.findByIdAndUpdate(userId, { isOnline: true });
        console.log(`✅ User ${userId} is online`);
      } catch (error) {
        console.error('Error updating user status:', error);
      }
    });

    // User goes offline
    socket.on('user:offline', async () => {
      try {
        await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
        console.log(`👋 User ${userId} went offline`);
      } catch (error) {
        console.error('Error updating user status:', error);
      }
    });

    // =====================================================
    // Notification Events
    // =====================================================

    // Join notification room
    socket.on('notifications:join', () => {
      socket.join(`notifications:${userId}`);
      console.log(`📬 User ${userId} joined notification room`);
    });

    // Leave notification room
    socket.on('notifications:leave', () => {
      socket.leave(`notifications:${userId}`);
      console.log(`📭 User ${userId} left notification room`);
    });

    // =====================================================
    // Message Events
    // =====================================================

    // Join conversation room
    socket.on('conversation:join', (conversationId: string) => {
      socket.join(`conversation:${conversationId}`);
      console.log(`💬 User ${userId} joined conversation ${conversationId}`);
    });

    // Leave conversation room
    socket.on('conversation:leave', (conversationId: string) => {
      socket.leave(`conversation:${conversationId}`);
      console.log(`💬 User ${userId} left conversation ${conversationId}`);
    });

    // Send message
    socket.on('message:send', async (data: { conversationId: string; recipientId: string; message: any }) => {
      // Broadcast to conversation room
      io.to(`conversation:${data.conversationId}`).emit('message:new', data.message);
      
      // Send notification to recipient
      io.to(`user:${data.recipientId}`).emit('notification:new', {
        type: 'message',
        data: data.message,
      });
    });

    // Typing indicator
    socket.on('typing:start', (conversationId: string) => {
      socket.to(`conversation:${conversationId}`).emit('user:typing', {
        userId,
        conversationId,
      });
    });

    socket.on('typing:stop', (conversationId: string) => {
      socket.to(`conversation:${conversationId}`).emit('user:stopped-typing', {
        userId,
        conversationId,
      });
    });

    // =====================================================
    // Story Events
    // =====================================================

    // Like story
    socket.on('story:like', async (data: { storyId: string; authorId: string; story: any }) => {
      // Send notification to story author
      if (data.authorId !== userId) {
        io.to(`user:${data.authorId}`).emit('notification:new', {
          type: 'like',
          story: data.story,
          from: userId,
        });
      }
    });

    // Comment on story
    socket.on('story:comment', async (data: { storyId: string; authorId: string; comment: any }) => {
      // Send notification to story author
      if (data.authorId !== userId) {
        io.to(`user:${data.authorId}`).emit('notification:new', {
          type: 'comment',
          story: data.story,
          comment: data.comment,
          from: userId,
        });
      }
    });

    // =====================================================
    // Disconnect Events
    // =====================================================
    
    socket.on('disconnect', async () => {
      console.log(`🔌 User disconnected: ${userId}`);
      
      // Remove from connected users
      connectedUsers.delete(userId);
      
      // Update user status
      try {
        await User.findByIdAndUpdate(userId, { 
          isOnline: false, 
          lastSeen: new Date() 
        });
      } catch (error) {
        console.error('Error updating user status on disconnect:', error);
      }
    });

    // =====================================================
    // Admin Events (Admin only)
    // =====================================================

    if (socket.userRole === 'admin') {
      // Broadcast to all users
      socket.on('admin:broadcast', (data: { message: string; type: string }) => {
        io.emit('admin:notification', data);
      });

      // Send notification to specific user
      socket.on('admin:notify-user', (data: { userId: string; message: string }) => {
        io.to(`user:${data.userId}`).emit('notification:new', {
          type: 'admin_message',
          message: data.message,
        });
      });
    }
  });

  console.log('✅ Socket.io initialized');
};

// =====================================================
// Utility Functions
// =====================================================

// Send notification to specific user
export const sendNotification = (io: SocketServer, userId: string, notification: any): void => {
  io.to(`user:${userId}`).emit('notification:new', notification);
};

// Send notification to multiple users
export const sendBulkNotifications = (io: SocketServer, userIds: string[], notification: any): void => {
  userIds.forEach(userId => {
    io.to(`user:${userId}`).emit('notification:new', notification);
  });
};

// Broadcast to all connected users
export const broadcast = (io: SocketServer, event: string, data: any): void => {
  io.emit(event, data);
};

// Send real-time update
export const sendRealTimeUpdate = (io: SocketServer, room: string, event: string, data: any): void => {
  io.to(room).emit(event, data);
};

// Get connected users count
export const getConnectedUsersCount = (): number => {
  return connectedUsers.size;
};

// Check if user is online
export const isUserOnline = (userId: string): boolean => {
  return connectedUsers.has(userId);
};

// Get connected users
export const getConnectedUsers = (): Map<string, { socketId: string; username: string }> => {
  return connectedUsers;
};

export default {
  initializeSocket,
  sendNotification,
  sendBulkNotifications,
  broadcast,
  sendRealTimeUpdate,
  getConnectedUsersCount,
  isUserOnline,
  getConnectedUsers,
};

