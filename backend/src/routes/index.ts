// =====================================================
// StoryTeller - Routes Index
// =====================================================

import { Router } from 'express';
import authRoutes from './auth';
import storyRoutes from './stories';
import userRoutes from './users';
import commentRoutes from './comments';
import notificationRoutes from './notifications';
import messageRoutes from './messages';
import adminRoutes from './admin';
import categoryRoutes from './categories';
import aiRoutes from './ai';

const router = Router();

// Health check route
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'API is running',
    timestamp: new Date().toISOString(),
  });
});

// Mount routes
router.use('/auth', authRoutes);
router.use('/stories', storyRoutes);
router.use('/users', userRoutes);
router.use('/comments', commentRoutes);
router.use('/notifications', notificationRoutes);
router.use('/messages', messageRoutes);
router.use('/admin', adminRoutes);
router.use('/categories', categoryRoutes);
router.use('/ai', aiRoutes);

export default router;

