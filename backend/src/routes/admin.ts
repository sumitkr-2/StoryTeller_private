// =====================================================
// StoryTeller - Admin Routes
// =====================================================

import { Router } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import User from '../models/User';
import Story from '../models/Story';
import Category from '../models/Category';
import { authenticate, authorize } from '../middleware/auth';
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
// Middleware to check admin role
// =====================================================
router.use(authenticate);
router.use(authorize('admin'));

// =====================================================
// @route   GET /api/admin/dashboard
// @desc    Get admin dashboard stats
// @access  Admin
// =====================================================
router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const [
      totalUsers,
      totalStories,
      totalPublishedStories,
      pendingStories,
      totalComments,
      usersGrowth,
      storiesGrowth,
    ] = await Promise.all([
      User.countDocuments(),
      Story.countDocuments(),
      Story.countDocuments({ status: 'published' }),
      Story.countDocuments({ status: 'pending' }),
      require('../models/Comment').countDocuments(),
      
      // Get user growth (last 30 days)
      User.aggregate([
        {
          $match: {
            createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      
      // Get story growth (last 30 days)
      Story.aggregate([
        {
          $match: {
            createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    // Get stories by category
    const storiesByCategory = await Story.aggregate([
      { $match: { status: 'published' } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
        },
      },
    ]);

    res.json({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalStories,
          totalPublishedStories,
          pendingStories,
          totalComments,
        },
        usersGrowth,
        storiesGrowth,
        storiesByCategory,
      },
    });
  })
);

// =====================================================
// @route   GET /api/admin/stories
// @desc    Get all stories (for moderation)
// @access  Admin
// =====================================================
router.get(
  '/stories',
  [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100'),
    query('status')
      .optional()
      .isIn(['draft', 'pending', 'approved', 'rejected', 'published'])
      .withMessage('Invalid status'),
    query('category')
      .optional()
      .isString(),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const query: any = {};
    if (req.query.status) {
      query.status = req.query.status;
    }
    if (req.query.category) {
      query.category = req.query.category;
    }

    const [stories, total] = await Promise.all([
      Story.find(query)
        .populate('author', 'username avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Story.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        stories,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  })
);

// =====================================================
// @route   PUT /api/admin/stories/:id/status
// @desc    Update story status (approve/reject)
// @access  Admin
// =====================================================
router.put(
  '/stories/:id/status',
  authenticate,
  authorize('admin'),
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid story ID'),
    body('status')
      .isIn(['approved', 'rejected'])
      .withMessage('Status must be approved or rejected'),
    body('reason')
      .optional()
      .isString()
      .withMessage('Reason must be a string'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { status, reason } = req.body;
    const story = await Story.findById(req.params.id);

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    // Update story status
    story.status = status === 'approved' ? 'approved' : 'rejected';
    
    if (status === 'approved') {
      story.publishedAt = new Date();
    }

    // Store AI verification feedback
    if (story.aiVerification) {
      story.aiVerification.status = status === 'approved' ? 'approved' : 'rejected';
      if (reason) {
        story.aiVerification.feedback = reason;
      }
    }

    await story.save();

    // TODO: Create notification for story author

    res.json({
      success: true,
      message: `Story ${status}`,
      data: { story },
    });
  })
);

// =====================================================
// @route   GET /api/admin/users
// @desc    Get all users
// @access  Admin
// =====================================================
router.get(
  '/users',
  [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100'),
    query('role')
      .optional()
      .isIn(['user', 'admin', 'moderator'])
      .withMessage('Invalid role'),
    query('status')
      .optional()
      .isIn(['active', 'inactive', 'banned', 'pending'])
      .withMessage('Invalid status'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const query: any = {};
    if (req.query.role) {
      query.role = req.query.role;
    }
    if (req.query.status) {
      query.status = req.query.status;
    }

    const [users, total] = await Promise.all([
      User.find(query)
        .select('-email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  })
);

// =====================================================
// @route   PUT /api/admin/users/:id/status
// @desc    Update user status (ban/unban)
// @access  Admin
// =====================================================
router.put(
  '/users/:id/status',
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid user ID'),
    body('status')
      .isIn(['active', 'inactive', 'banned'])
      .withMessage('Invalid status'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { status } = req.body;

    // Prevent banning yourself
    if (req.params.id === req.userId) {
      throw ApiError.badRequest('You cannot ban yourself');
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    user.status = status;
    await user.save();

    res.json({
      success: true,
      message: `User ${status}`,
      data: { user },
    });
  })
);

// =====================================================
// @route   PUT /api/admin/users/:id/role
// @desc    Update user role
// @access  Admin
// =====================================================
router.put(
  '/users/:id/role',
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid user ID'),
    body('role')
      .isIn(['user', 'admin', 'moderator'])
      .withMessage('Invalid role'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { role } = req.body;

    // Prevent demoting yourself
    if (req.params.id === req.userId) {
      throw ApiError.badRequest('You cannot change your own role');
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    user.role = role;
    await user.save();

    res.json({
      success: true,
      message: `User role updated to ${role}`,
      data: { user },
    });
  })
);

// =====================================================
// @route   POST /api/admin/categories
// @desc    Create a new category
// @access  Admin
// =====================================================
router.post(
  '/categories',
  [
    body('name')
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage('Category name must be between 2 and 50 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Description cannot exceed 500 characters'),
    body('color')
      .optional()
      .matches(/^#[0-9A-Fa-f]{6}$/)
      .withMessage('Color must be a valid hex color'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { name, description, icon, color } = req.body;

    // Check if category exists
    const existingCategory = await Category.findOne({ name: { $regex: new RegExp(`^${name}$`, 'i') } });
    if (existingCategory) {
      throw ApiError.badRequest('Category already exists');
    }

    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const category = await Category.create({
      name,
      slug,
      description,
      icon,
      color: color || '#3B82F6',
    });

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      data: { category },
    });
  })
);

// =====================================================
// @route   PUT /api/admin/categories/:id
// @desc    Update a category
// @access  Admin
// =====================================================
router.put(
  '/categories/:id',
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid category ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) {
      throw ApiError.notFound('Category not found');
    }

    const allowedFields = ['name', 'description', 'icon', 'color', 'isActive', 'order'];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        (category as any)[field] = req.body[field];
      }
    });

    // Update slug if name changed
    if (req.body.name && req.body.name !== category.name) {
      category.slug = req.body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    }

    await category.save();

    res.json({
      success: true,
      message: 'Category updated successfully',
      data: { category },
    });
  })
);

// =====================================================
// @route   DELETE /api/admin/categories/:id
// @desc    Delete a category
// @access  Admin
// =====================================================
router.delete(
  '/categories/:id',
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid category ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) {
      throw ApiError.notFound('Category not found');
    }

    // Check if category has stories
    const storyCount = await Story.countDocuments({ category: category.slug });
    if (storyCount > 0) {
      throw ApiError.badRequest('Cannot delete category with stories. Move stories first.');
    }

    await category.deleteOne();

    res.json({
      success: true,
      message: 'Category deleted successfully',
    });
  })
);

// =====================================================
// @route   GET /api/admin/messages
// @desc    Get all admin messages (from users)
// @access  Admin
// =====================================================
router.get(
  '/messages',
  asyncHandler(async (req, res) => {
    // This would typically be a separate collection for admin inquiries
    // For now, we'll use notifications of type 'admin_message'
    const Notification = require('../models/Notification');
    
    const messages = await Notification.find({ type: 'admin_message' })
      .populate('sender', 'username avatar')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: { messages },
    });
  })
);

// =====================================================
// @route   POST /api/admin/messages/send
// @desc    Send message to user
// @access  Admin
// =====================================================
router.post(
  '/messages/send',
  [
    body('recipientId')
      .isMongoId()
      .withMessage('Invalid recipient ID'),
    body('message')
      .trim()
      .isLength({ min: 1, max: 5000 })
      .withMessage('Message must be between 1 and 5000 characters'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { recipientId, message: messageContent } = req.body;

    const Notification = require('../models/Notification');

    const notification = await Notification.create({
      type: 'admin_message',
      recipient: recipientId,
      sender: req.userId,
      message: messageContent,
    });

    await notification.populate('sender', 'username avatar');

    // TODO: Send real-time notification

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: { notification },
    });
  })
);

export default router;

