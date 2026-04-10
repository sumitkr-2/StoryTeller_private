// =====================================================
// StoryTeller - User Routes
// =====================================================

import { Router } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import User from '../models/User';
import Story from '../models/Story';
import { authenticate, optionalAuth, authorize } from '../middleware/auth';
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
// @route   GET /api/users/profile/:username
// @desc    Get user profile by username
// @access  Public
// =====================================================
router.get(
  '/profile/:username',
  optionalAuth,
  [
    param('username')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Username is required'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ username: req.params.username })
      .select('-email -notificationSettings');

    if (!user) {
      throw ApiError.notFound('User not found');
    }

    // Get user's stories
    const stories = await Story.find({
      author: user._id,
      status: 'published',
      visibility: 'public',
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    res.json({
      success: true,
      data: {
        user,
        stories,
        isFollowing: req.userId 
          ? user.followers.some((f: any) => f.toString() === req.userId)
          : false,
      },
    });
  })
);

// =====================================================
// @route   PUT /api/users/profile
// @desc    Update current user's profile
// @access  Private
// =====================================================
router.put(
  '/profile',
  authenticate,
  [
    body('username')
      .optional()
      .trim()
      .isLength({ min: 3, max: 30 })
      .withMessage('Username must be between 3 and 30 characters')
      .matches(/^[a-zA-Z0-9_]+$/)
      .withMessage('Username can only contain letters, numbers, and underscores'),
    body('bio')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Bio cannot exceed 500 characters'),
    body('avatar')
      .optional()
      .isURL()
      .withMessage('Avatar must be a valid URL'),
    body('socialLinks')
      .optional()
      .isObject()
      .withMessage('Social links must be an object'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    const allowedFields = ['username', 'bio', 'avatar', 'socialLinks'];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === 'socialLinks') {
          user.socialLinks = {
            ...user.socialLinks,
            ...req.body.socialLinks,
          };
        } else {
          (user as any)[field] = req.body[field];
        }
      }
    });

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: { user: user.toJSON() },
    });
  })
);

// =====================================================
// @route   GET /api/users/:id/stories
// @desc    Get user's stories
// @access  Public
// =====================================================
router.get(
  '/:id/stories',
  optionalAuth,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid user ID'),
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('Limit must be between 1 and 50'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.params.id);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    // If viewing own stories, show all statuses
    const isOwner = req.userId === req.params.id;
    
    const query: any = {
      author: req.params.id,
    };

    if (!isOwner) {
      query.status = 'published';
      query.visibility = 'public';
    }

    const [stories, total] = await Promise.all([
      Story.find(query)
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
// @route   POST /api/users/:id/follow
// @desc    Follow/unfollow a user
// @access  Private
// =====================================================
router.post(
  '/:id/follow',
  authenticate,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid user ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    if (req.params.id === req.userId) {
      throw ApiError.badRequest('You cannot follow yourself');
    }

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      throw ApiError.notFound('User not found');
    }

    const currentUser = await User.findById(req.userId);
    if (!currentUser) {
      throw ApiError.notFound('User not found');
    }

    const isFollowing = currentUser.following.some(
      (id: any) => id.toString() === req.params.id
    );

    if (isFollowing) {
      // Unfollow
      currentUser.following = currentUser.following.filter(
        (id: any) => id.toString() !== req.params.id
      );
      targetUser.followers = targetUser.followers.filter(
        (id: any) => id.toString() !== req.userId
      );
    } else {
      // Follow
      currentUser.following.push(req.params.id as any);
      targetUser.followers.push(req.userId as any);
      
      // TODO: Create notification
    }

    await Promise.all([currentUser.save(), targetUser.save()]);

    res.json({
      success: true,
      message: isFollowing ? 'User unfollowed' : 'User followed',
      data: {
        isFollowing: !isFollowing,
        followersCount: targetUser.followers.length,
        followingCount: currentUser.following.length,
      },
    });
  })
);

// =====================================================
// @route   GET /api/users/:id/followers
// @desc    Get user's followers
// @access  Public
// =====================================================
router.get(
  '/:id/followers',
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid user ID'),
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('Limit must be between 1 and 50'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.params.id);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    const followers = await User.find({
      _id: { $in: user.followers },
    })
      .select('username avatar bio stats')
      .skip(skip)
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: {
        followers,
        total: user.followers.length,
      },
    });
  })
);

// =====================================================
// @route   GET /api/users/:id/following
// @desc    Get users that this user is following
// @access  Public
// =====================================================
router.get(
  '/:id/following',
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid user ID'),
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('Limit must be between 1 and 50'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.params.id);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    const following = await User.find({
      _id: { $in: user.following },
    })
      .select('username avatar bio stats')
      .skip(skip)
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: {
        following,
        total: user.following.length,
      },
    });
  })
);

// =====================================================
// @route   PUT /api/users/notification-settings
// @desc    Update notification settings
// @access  Private
// =====================================================
router.put(
  '/notification-settings',
  authenticate,
  [
    body('emailNotifications')
      .optional()
      .isBoolean()
      .withMessage('Email notifications must be a boolean'),
    body('pushNotifications')
      .optional()
      .isBoolean()
      .withMessage('Push notifications must be a boolean'),
    body('storyNotifications')
      .optional()
      .isBoolean()
      .withMessage('Story notifications must be a boolean'),
    body('commentNotifications')
      .optional()
      .isBoolean()
      .withMessage('Comment notifications must be a boolean'),
    body('followNotifications')
      .optional()
      .isBoolean()
      .withMessage('Follow notifications must be a boolean'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    if (user.notificationSettings) {
      Object.keys(req.body).forEach((key) => {
        if (key in user.notificationSettings) {
          (user.notificationSettings as any)[key] = req.body[key];
        }
      });
    } else {
      user.notificationSettings = req.body;
    }

    await user.save();

    res.json({
      success: true,
      message: 'Notification settings updated',
      data: { notificationSettings: user.notificationSettings },
    });
  })
);

// =====================================================
// @route   GET /api/users/search
// @desc    Search users
// @access  Public
// =====================================================
router.get(
  '/search',
  [
    query('q')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Search query is required'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('Limit must be between 1 and 50'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const limit = parseInt(req.query.limit as string) || 20;
    const searchQuery = req.query.q as string;

    const users = await User.find({
      $or: [
        { username: { $regex: searchQuery, $options: 'i' } },
        { bio: { $regex: searchQuery, $options: 'i' } },
      ],
      status: 'active',
    })
      .select('username avatar bio stats')
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: { users },
    });
  })
);

export default router;

