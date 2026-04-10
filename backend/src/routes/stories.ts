// =====================================================
// StoryTeller - Story Routes
// =====================================================

import { Router } from 'express';
import { body, query, param, validationResult } from 'express-validator';
import Story from '../models/Story';
import User from '../models/User';
import { authenticate, optionalAuth, authorize } from '../middleware/auth';
import { asyncHandler, ApiError } from '../middleware/errorHandler';
import { IStoryDocument } from '../models/Story';

const router = Router();

// =====================================================
// Validation Helpers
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
// @route   GET /api/stories
// @desc    Get all stories with filtering
// @access  Public
// =====================================================
router.get(
  '/',
  optionalAuth,
  [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('Limit must be between 1 and 50'),
    query('category')
      .optional()
      .isIn([
        'fantasy', 'science-fiction', 'biography', 'real-life',
        'horror', 'romance', 'mystery', 'thriller', 'adventure',
        'comedy', 'drama', 'poetry', 'non-fiction', 'other',
      ])
      .withMessage('Invalid category'),
    query('sortBy')
      .optional()
      .isIn(['createdAt', 'likes', 'views', 'readingTime'])
      .withMessage('Invalid sort field'),
    query('status')
      .optional()
      .isIn(['draft', 'pending', 'approved', 'rejected', 'published'])
      .withMessage('Invalid status'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    // Build query
    const query: any = {
      status: 'published',
      visibility: 'public',
    };

    if (req.query.category) {
      query.category = req.query.category;
    }

    if (req.query.author) {
      query.author = req.query.author;
    }

    if (req.query.search) {
      query.$text = { $search: req.query.search as string };
    }

    // Build sort
    const sortBy = (req.query.sortBy as string) || 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
    const sort: any = {};
    sort[sortBy] = sortOrder;

    // Execute query
    const [stories, total] = await Promise.all([
      Story.find(query)
        .populate('author', 'username avatar')
        .sort(sort)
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
// @route   GET /api/stories/feed
// @desc    Get personalized feed for logged in user
// @access  Private
// =====================================================
router.get(
  '/feed',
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
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const user = await User.findById(req.userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    // Get stories from followed users and recommended categories
    const following = user.following || [];
    
    const query = {
      status: 'published',
      visibility: 'public',
      $or: [
        { author: { $in: following } },
        { category: { $in: user.following } },
      ],
    };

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
// @route   GET /api/stories/:id
// @desc    Get single story
// @access  Public
// =====================================================
router.get(
  '/:id',
  optionalAuth,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid story ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const story = await Story.findById(req.params.id)
      .populate('author', 'username avatar bio stats')
      .populate('category');

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    // Check visibility
    if (story.visibility === 'private' && story.author._id.toString() !== req.userId) {
      throw ApiError.forbidden('This story is private');
    }

    // Increment views
    story.views += 1;
    await story.save();

    res.json({
      success: true,
      data: { story },
    });
  })
);

// =====================================================
// @route   GET /api/stories/slug/:slug
// @desc    Get story by slug
// @access  Public
// =====================================================
router.get(
  '/slug/:slug',
  optionalAuth,
  [
    param('slug')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Slug is required'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const story = await Story.findOne({ slug: req.params.slug })
      .populate('author', 'username avatar bio stats')
      .populate('category');

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    // Check visibility
    if (story.visibility === 'private' && story.author._id.toString() !== req.userId) {
      throw ApiError.forbidden('This story is private');
    }

    // Increment views
    story.views += 1;
    await story.save();

    res.json({
      success: true,
      data: { story },
    });
  })
);

// =====================================================
// @route   POST /api/stories
// @desc    Create a new story
// @access  Private
// =====================================================
router.post(
  '/',
  authenticate,
  [
    body('title')
      .trim()
      .isLength({ min: 3, max: 200 })
      .withMessage('Title must be between 3 and 200 characters'),
    body('content')
      .trim()
      .isLength({ min: 50 })
      .withMessage('Content must be at least 50 characters'),
    body('category')
      .isIn([
        'fantasy', 'science-fiction', 'biography', 'real-life',
        'horror', 'romance', 'mystery', 'thriller', 'adventure',
        'comedy', 'drama', 'poetry', 'non-fiction', 'other',
      ])
      .withMessage('Invalid category'),
    body('excerpt')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Excerpt cannot exceed 500 characters'),
    body('tags')
      .optional()
      .isArray()
      .withMessage('Tags must be an array'),
    body('tags.*')
      .optional()
      .isString()
      .trim()
      .isLength({ max: 30 }),
    body('coverImage')
      .optional()
      .isURL()
      .withMessage('Cover image must be a valid URL'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const {
      title,
      content,
      excerpt,
      coverImage,
      category,
      tags,
      visibility,
      contentRating,
    } = req.body;

    // Create story
    const story = new Story({
      title,
      content,
      excerpt: excerpt || content.substring(0, 200) + '...',
      coverImage,
      category,
      tags: tags || [],
      author: req.userId,
      visibility: visibility || 'public',
      contentRating: contentRating || 'general',
      status: 'pending', // Default to pending for AI verification
    });

    await story.save();

    // Trigger AI verification (we'll implement this later)
    // await verifyStoryWithAI(story._id);

    res.status(201).json({
      success: true,
      message: 'Story created successfully and submitted for verification',
      data: { story },
    });
  })
);

// =====================================================
// @route   PUT /api/stories/:id
// @desc    Update a story
// @access  Private
// =====================================================
router.put(
  '/:id',
  authenticate,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid story ID'),
    body('title')
      .optional()
      .trim()
      .isLength({ min: 3, max: 200 }),
    body('content')
      .optional()
      .trim()
      .isLength({ min: 50 }),
    body('category')
      .optional()
      .isIn([
        'fantasy', 'science-fiction', 'biography', 'real-life',
        'horror', 'romance', 'mystery', 'thriller', 'adventure',
        'comedy', 'drama', 'poetry', 'non-fiction', 'other',
      ]),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const story = await Story.findById(req.params.id);

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    // Check ownership
    if (story.author.toString() !== req.userId) {
      throw ApiError.forbidden('You can only edit your own stories');
    }

    // Don't allow editing published stories (optional)
    if (story.status === 'published' && req.body.content) {
      // If editing content of published story, resubmit for verification
      req.body.status = 'pending';
    }

    // Update fields
    const allowedFields = ['title', 'content', 'excerpt', 'coverImage', 'category', 'tags', 'visibility', 'contentRating', 'status'];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        (story as any)[field] = req.body[field];
      }
    });

    await story.save();

    res.json({
      success: true,
      message: 'Story updated successfully',
      data: { story },
    });
  })
);

// =====================================================
// @route   DELETE /api/stories/:id
// @desc    Delete a story
// @access  Private
// =====================================================
router.delete(
  '/:id',
  authenticate,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid story ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const story = await Story.findById(req.params.id);

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    // Check ownership or admin
    if (story.author.toString() !== req.userId && req.user?.role !== 'admin') {
      throw ApiError.forbidden('You can only delete your own stories');
    }

    await story.deleteOne();

    res.json({
      success: true,
      message: 'Story deleted successfully',
    });
  })
);

// =====================================================
// @route   POST /api/stories/:id/like
// @desc    Like/unlike a story
// @access  Private
// =====================================================
router.post(
  '/:id/like',
  authenticate,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid story ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const story = await Story.findById(req.params.id);

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    const userId = req.userId;
    const likeIndex = story.likes.findIndex((id) => id.toString() === userId);

    if (likeIndex > -1) {
      // Unlike
      story.likes.splice(likeIndex, 1);
    } else {
      // Like
      story.likes.push(userId as any);
      
      // TODO: Create notification for story author
    }

    await story.save();

    res.json({
      success: true,
      message: likeIndex > -1 ? 'Story unliked' : 'Story liked',
      data: {
        likesCount: story.likes.length,
        isLiked: likeIndex === -1,
      },
    });
  })
);

// =====================================================
// @route   POST /api/stories/:id/bookmark
// @desc    Bookmark/unbookmark a story
// @access  Private
// =====================================================
router.post(
  '/:id/bookmark',
  authenticate,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid story ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const story = await Story.findById(req.params.id);

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    const userId = req.userId;
    const bookmarkIndex = story.bookmarks.findIndex((id) => id.toString() === userId);

    if (bookmarkIndex > -1) {
      // Remove bookmark
      story.bookmarks.splice(bookmarkIndex, 1);
    } else {
      // Add bookmark
      story.bookmarks.push(userId as any);
    }

    await story.save();

    res.json({
      success: true,
      message: bookmarkIndex > -1 ? 'Bookmark removed' : 'Story bookmarked',
      data: {
        isBookmarked: bookmarkIndex === -1,
      },
    });
  })
);

// =====================================================
// @route   GET /api/stories/user/drafts
// @desc    Get user's draft stories
// @access  Private
// =====================================================
router.get(
  '/user/drafts',
  authenticate,
  asyncHandler(async (req, res) => {
    const stories = await Story.find({
      author: req.userId,
      status: 'draft',
    })
      .sort({ updatedAt: -1 })
      .lean();

    res.json({
      success: true,
      data: { stories },
    });
  })
);

// =====================================================
// @route   GET /api/stories/user/bookmarks
// @desc    Get user's bookmarked stories
// @access  Private
// =====================================================
router.get(
  '/user/bookmarks',
  authenticate,
  asyncHandler(async (req, res) => {
    const stories = await Story.find({
      bookmarks: req.userId,
      status: 'published',
    })
      .populate('author', 'username avatar')
      .sort({ updatedAt: -1 })
      .lean();

    res.json({
      success: true,
      data: { stories },
    });
  })
);

export default router;

