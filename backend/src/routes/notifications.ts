// =====================================================
// StoryTeller - Notification Routes
// =====================================================

import { Router } from 'express';
import { param, query, validationResult } from 'express-validator';
import Notification from '../models/Notification';
import { authenticate } from '../middleware/auth';
import { asyncHandler, ApiError } from '../middleware/errorHandler';

const router = Router();

// =====================================================
// Validation Helper
// =====================================================
const handleValidationErrors = (req: any, res: any, next: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((err: any) => ({
        field: err.path,
        message: err.msg,
      })),
    });
  }
  next();
};

// =====================================================
// @route   GET /api/notifications
// @desc    Get user's notifications
// @access  Private
// =====================================================
router.get(
  '/',
  authenticate,
  [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('Limit must be between 1 and 50'),
    query('unreadOnly')
      .optional()
      .isBoolean()
      .withMessage('unreadOnly must be a boolean'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;
    const unreadOnly = req.query.unreadOnly === 'true';

    const query: any = { recipient: req.userId };
    if (unreadOnly) {
      query.isRead = false;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(query)
        .populate('sender', 'username avatar')
        .populate('story', 'title slug')
        .populate('comment', 'content')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(query),
      Notification.countDocuments({ recipient: req.userId, isRead: false }),
    ]);

    res.json({
      success: true,
      data: {
        notifications,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
        unreadCount,
      },
    });
  })
);

// =====================================================
// @route   GET /api/notifications/count
// @desc    Get unread notification count
// @access  Private
// =====================================================
router.get(
  '/count',
  authenticate,
  asyncHandler(async (req, res) => {
    const count = await Notification.countDocuments({
      recipient: req.userId,
      isRead: false,
    });

    res.json({
      success: true,
      data: { count },
    });
  })
);

// =====================================================
// @route   PUT /api/notifications/:id/read
// @desc    Mark a notification as read
// @access  Private
// =====================================================
router.put(
  '/:id/read',
  authenticate,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid notification ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const notification = await Notification.findOne({
      _id: req.params.id,
      recipient: req.userId,
    });

    if (!notification) {
      throw ApiError.notFound('Notification not found');
    }

    notification.isRead = true;
    await notification.save();

    res.json({
      success: true,
      message: 'Notification marked as read',
      data: { notification },
    });
  })
);

// =====================================================
// @route   PUT /api/notifications/read-all
// @desc    Mark all notifications as read
// @access  Private
// =====================================================
router.put(
  '/read-all',
  authenticate,
  asyncHandler(async (req, res) => {
    await Notification.updateMany(
      { recipient: req.userId, isRead: false },
      { isRead: true }
    );

    res.json({
      success: true,
      message: 'All notifications marked as read',
    });
  })
);

// =====================================================
// @route   DELETE /api/notifications/:id
// @desc    Delete a notification
// @access  Private
// =====================================================
router.delete(
  '/:id',
  authenticate,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid notification ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.userId,
    });

    if (!notification) {
      throw ApiError.notFound('Notification not found');
    }

    res.json({
      success: true,
      message: 'Notification deleted',
    });
  })
);

export default router;

