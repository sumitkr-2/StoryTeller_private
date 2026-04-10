// =====================================================
// StoryTeller - Comment Routes
// =====================================================

import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import Comment from '../models/Comment';
import Story from '../models/Story';
import { authenticate, optionalAuth } from '../middleware/auth';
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
// @route   GET /api/comments/story/:storyId
// @desc    Get comments for a story
// @access  Public
// =====================================================
router.get(
  '/story/:storyId',
  optionalAuth,
  [
    param('storyId')
      .isMongoId()
      .withMessage('Invalid story ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { storyId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    // Check if story exists
    const story = await Story.findById(storyId);
    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    const comments = await Comment.find({
      story: storyId,
      parentComment: null, // Only get top-level comments
    })
      .populate('author', 'username avatar')
      .populate({
        path: 'replies',
        populate: {
          path: 'author',
          select: 'username avatar',
        },
        options: { limit: 3 },
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Comment.countDocuments({
      story: storyId,
      parentComment: null,
    });

    res.json({
      success: true,
      data: {
        comments,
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
// @route   POST /api/comments
// @desc    Create a comment
// @access  Private
// =====================================================
router.post(
  '/',
  authenticate,
  [
    body('content')
      .trim()
      .isLength({ min: 1, max: 5000 })
      .withMessage('Comment must be between 1 and 5000 characters'),
    body('storyId')
      .isMongoId()
      .withMessage('Invalid story ID'),
    body('parentCommentId')
      .optional()
      .isMongoId()
      .withMessage('Invalid parent comment ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { content, storyId, parentCommentId } = req.body;

    // Check if story exists
    const story = await Story.findById(storyId);
    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    // Create comment
    const comment = new Comment({
      content,
      author: req.userId,
      story: storyId,
      parentComment: parentCommentId || null,
    });

    await comment.save();

    // If it's a reply, update parent comment
    if (parentCommentId) {
      await Comment.findByIdAndUpdate(parentCommentId, {
        $push: { replies: comment._id },
      });
    }

    // Update story comments count
    await Story.findByIdAndUpdate(storyId, {
      $inc: { commentsCount: 1 },
    });

    // TODO: Create notification for story author or parent comment author

    await comment.populate('author', 'username avatar');

    res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      data: { comment },
    });
  })
);

// =====================================================
// @route   PUT /api/comments/:id
// @desc    Update a comment
// @access  Private
// =====================================================
router.put(
  '/:id',
  authenticate,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid comment ID'),
    body('content')
      .trim()
      .isLength({ min: 1, max: 5000 })
      .withMessage('Comment must be between 1 and 5000 characters'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      throw ApiError.notFound('Comment not found');
    }

    // Check ownership
    if (comment.author.toString() !== req.userId) {
      throw ApiError.forbidden('You can only edit your own comments');
    }

    comment.content = req.body.content;
    comment.isEdited = true;

    await comment.save();
    await comment.populate('author', 'username avatar');

    res.json({
      success: true,
      message: 'Comment updated successfully',
      data: { comment },
    });
  })
);

// =====================================================
// @route   DELETE /api/comments/:id
// @desc    Delete a comment
// @access  Private
// =====================================================
router.delete(
  '/:id',
  authenticate,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid comment ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      throw ApiError.notFound('Comment not found');
    }

    // Check ownership or admin
    if (comment.author.toString() !== req.userId && req.user?.role !== 'admin') {
      throw ApiError.forbidden('You can only delete your own comments');
    }

    // If it's a parent comment, delete all replies
    if (comment.replies.length > 0) {
      await Comment.deleteMany({ _id: { $in: comment.replies } });
    }

    // Update parent comment replies count
    if (comment.parentComment) {
      await Comment.findByIdAndUpdate(comment.parentComment, {
        $pull: { replies: comment._id },
      });
    }

    // Update story comments count
    await Story.findByIdAndUpdate(comment.story, {
      $inc: { commentsCount: -1 - comment.replies.length },
    });

    await comment.deleteOne();

    res.json({
      success: true,
      message: 'Comment deleted successfully',
    });
  })
);

// =====================================================
// @route   POST /api/comments/:id/like
// @desc    Like/unlike a comment
// @access  Private
// =====================================================
router.post(
  '/:id/like',
  authenticate,
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid comment ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      throw ApiError.notFound('Comment not found');
    }

    const likeIndex = comment.likes.findIndex(
      (id) => id.toString() === req.userId
    );

    if (likeIndex > -1) {
      // Unlike
      comment.likes.splice(likeIndex, 1);
    } else {
      // Like
      comment.likes.push(req.userId as any);
    }

    await comment.save();

    res.json({
      success: true,
      message: likeIndex > -1 ? 'Comment unliked' : 'Comment liked',
      data: {
        likesCount: comment.likes.length,
        isLiked: likeIndex === -1,
      },
    });
  })
);

// =====================================================
// @route   GET /api/comments/:id/replies
// @desc    Get replies to a comment
// @access  Public
// =====================================================
router.get(
  '/:id/replies',
  [
    param('id')
      .isMongoId()
      .withMessage('Invalid comment ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      throw ApiError.notFound('Comment not found');
    }

    const replies = await Comment.find({
      parentComment: req.params.id,
    })
      .populate('author', 'username avatar')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: { replies },
    });
  })
);

export default router;

