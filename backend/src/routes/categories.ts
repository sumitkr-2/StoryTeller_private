// =====================================================
// StoryTeller - Category Routes
// =====================================================

import { Router } from 'express';
import Category from '../models/Category';
import { optionalAuth } from '../middleware/auth';
import { asyncHandler, ApiError } from '../middleware/errorHandler';

const router = Router();

// =====================================================
// @route   GET /api/categories
// @desc    Get all active categories
// @access  Public
// =====================================================
router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const categories = await Category.find({ isActive: true })
      .sort({ order: 1, name: 1 })
      .lean();

    // Get story count for each category
    const Story = require('../models/Story');
    const categoriesWithCount = await Promise.all(
      categories.map(async (category) => {
        const count = await Story.countDocuments({
          category: category.slug,
          status: 'published',
        });
        return {
          ...category,
          storyCount: count,
        };
      })
    );

    res.json({
      success: true,
      data: { categories: categoriesWithCount },
    })
  })
);

// =====================================================
// @route   GET /api/categories/:slug
// @desc    Get category by slug
// @access  Public
// =====================================================
router.get(
  '/:slug',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const category = await Category.findOne({
      slug: req.params.slug,
      isActive: true,
    }).lean();

    if (!category) {
      throw ApiError.notFound('Category not found');
    }

    res.json({
      success: true,
      data: { category },
    });
  })
);

// =====================================================
// @route   GET /api/categories/:slug/stories
// @desc    Get stories in a category
// @access  Public
// =====================================================
router.get(
  '/:slug/stories',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const category = await Category.findOne({
      slug: req.params.slug,
      isActive: true,
    });

    if (!category) {
      throw ApiError.notFound('Category not found');
    }

    const Story = require('../models/Story');

    const [stories, total] = await Promise.all([
      Story.find({
        category: category.slug,
        status: 'published',
        visibility: 'public',
      })
        .populate('author', 'username avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Story.countDocuments({
        category: category.slug,
        status: 'published',
        visibility: 'public',
      }),
    ]);

    res.json({
      success: true,
      data: {
        category,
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

export default router;

