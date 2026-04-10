// =====================================================
// StoryTeller - AI Routes
// =====================================================

import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import Story from '../models/Story';
import Notification from '../models/Notification';
import { authenticate, authorize } from '../middleware/auth';
import { asyncHandler, ApiError } from '../middleware/errorHandler';
import config from '../config';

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
// @route   POST /api/ai/verify/:storyId
// @desc    Verify a story with AI (manual trigger)
// @access  Admin
// =====================================================
router.post(
  '/verify/:storyId',
  authenticate,
  authorize('admin'),
  [
    param('storyId')
      .isMongoId()
      .withMessage('Invalid story ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const story = await Story.findById(req.params.storyId);

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    // Start verification process
    const result = await verifyStory(story);

    // Update story with verification result
    story.aiVerification = {
      status: result.status,
      score: result.score,
      reasons: result.reasons,
      feedback: result.feedback,
      verifiedAt: new Date(),
      model: config.openai.model,
    };

    // If rejected, update story status
    if (result.status === 'rejected') {
      story.status = 'rejected';
    }

    await story.save();

    // Notify author
    await Notification.createNotification(
      result.status === 'approved' ? 'story_approved' : 'story_rejected',
      story.author.toString(),
      {
        story: story._id.toString(),
        message: result.feedback,
      }
    );

    res.json({
      success: true,
      message: `Story ${result.status}`,
      data: {
        story: {
          id: story._id,
          status: story.status,
          aiVerification: story.aiVerification,
        },
        verification: result,
      },
    });
  })
);

// =====================================================
// @route   GET /api/ai/status/:storyId
// @desc    Get AI verification status for a story
// @access  Private
// =====================================================
router.get(
  '/status/:storyId',
  authenticate,
  [
    param('storyId')
      .isMongoId()
      .withMessage('Invalid story ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const story = await Story.findById(req.params.storyId)
      .select('aiVerification status author')
      .populate('author', 'username');

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    // Check if user is author or admin
    if (
      story.author._id.toString() !== req.userId &&
      req.user?.role !== 'admin'
    ) {
      throw ApiError.forbidden('Access denied');
    }

    res.json({
      success: true,
      data: {
        aiVerification: story.aiVerification,
        storyStatus: story.status,
      },
    });
  })
);

// =====================================================
// @route   POST /api/ai/review-feedback
// @desc    Submit feedback on AI decision (for admins)
// @access  Admin
// =====================================================
router.post(
  '/review-feedback',
  authenticate,
  authorize('admin'),
  [
    body('storyId')
      .isMongoId()
      .withMessage('Invalid story ID'),
    body('decision')
      .isIn(['approved', 'rejected'])
      .withMessage('Decision must be approved or rejected'),
    body('feedback')
      .optional()
      .isString()
      .withMessage('Feedback must be a string'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { storyId, decision, feedback } = req.body;

    const story = await Story.findById(storyId);

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    // Update story status based on admin decision
    story.status = decision === 'approved' ? 'approved' : 'rejected';
    
    if (story.aiVerification) {
      story.aiVerification.status = decision === 'approved' ? 'approved' : 'rejected';
      story.aiVerification.feedback = feedback || story.aiVerification.feedback;
      story.aiVerification.verifiedAt = new Date();
    }

    await story.save();

    // Notify author
    await Notification.createNotification(
      decision === 'approved' ? 'story_approved' : 'story_rejected',
      story.author.toString(),
      {
        story: story._id.toString(),
        message: feedback || `Your story has been ${decision} by an administrator.`,
      }
    );

    res.json({
      success: true,
      message: `Story ${decision}`,
      data: { story },
    });
  })
);

// =====================================================
// AI Verification Function
// =====================================================
async function verifyStory(story: any): Promise<{
  status: 'approved' | 'rejected' | 'needs_review';
  score: number;
  reasons: string[];
  feedback: string;
}> {
  // Check if OpenAI API key is configured
  if (!config.openai.apiKey) {
    // Fallback to rule-based verification
    return ruleBasedVerification(story);
  }

  try {
    const OpenAI = require('openai');
    const openai = new OpenAI({ apiKey: config.openai.apiKey });

    const systemPrompt = `You are a content moderation and quality assessment AI for a story sharing platform. 
    Your task is to verify stories for:
    1. Appropriate content (no hate speech, violence, sexual content, etc.)
    2. Quality (readable, coherent, meets minimum length requirements)
    3. Category appropriateness
    4. Potential policy violations

    Return your assessment in JSON format with:
    - status: "approved" | "rejected" | "needs_review"
    - score: 0-100 (quality score)
    - reasons: array of specific issues found (if any)
    - feedback: constructive feedback for the author
    `;

    const userPrompt = `Please verify this story:
    
    Title: ${story.title}
    Category: ${story.category}
    Content: ${story.content.substring(0, 3000)} ${story.content.length > 3000 ? '...(truncated)' : ''}
    
    Provide your assessment in JSON format.`;

    const response = await openai.chat.completions.create({
      model: config.openai.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 1000,
    });

    const content = response.choices[0]?.message?.content || '';
    
    // Parse JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      return {
        status: result.status || 'needs_review',
        score: result.score || 50,
        reasons: result.reasons || [],
        feedback: result.feedback || '',
      };
    }

    // Fallback if JSON parsing fails
    return {
      status: 'needs_review',
      score: 50,
      reasons: [],
      feedback: 'Unable to parse AI response. Manual review required.',
    };
  } catch (error) {
    console.error('AI Verification Error:', error);
    // Fallback to rule-based verification
    return ruleBasedVerification(story);
  }
}

// =====================================================
// Rule-Based Verification (Fallback)
// =====================================================
function ruleBasedVerification(story: any): Promise<{
  status: 'approved' | 'rejected' | 'needs_review';
  score: number;
  reasons: string[];
  feedback: string;
}> {
  return new Promise((resolve) => {
    const reasons: string[] = [];
    let score = 100;

    // Check minimum length
    const wordCount = story.content.split(/\s+/).length;
    if (wordCount < 50) {
      reasons.push('Story is too short (less than 50 words)');
      score -= 20;
    }

    // Check for inappropriate content patterns (basic)
    const inappropriatePatterns = [
      /\b(kill|murder|death|die)\b.*\b(you|your|people|kids|children)\b/i,
      /\b(hate|worthless|useless)\b/i,
    ];

    for (const pattern of inappropriatePatterns) {
      if (pattern.test(story.content)) {
        reasons.push('Content may contain sensitive material');
        score -= 10;
      }
    }

    // Check for spam patterns
    if (story.content.toLowerCase().includes('click here') || 
        story.content.toLowerCase().includes('buy now')) {
      reasons.push('Content may contain promotional material');
      score -= 15;
    }

    // Determine status based on score
    let status: 'approved' | 'rejected' | 'needs_review';
    if (score >= 80) {
      status = 'approved';
    } else if (score < 50) {
      status = 'rejected';
    } else {
      status = 'needs_review';
    }

    resolve({
      status,
      score: Math.max(0, score),
      reasons,
      feedback: reasons.length > 0 
        ? `Issues found: ${reasons.join(', ')}`
        : 'Story meets basic requirements. Ready for review.',
    });
  });
}

// =====================================================
// @route   POST /api/ai/analyze-suggestions
// @desc    Get AI suggestions for story improvement
// @access  Private (Story Author or Admin)
// =====================================================
router.post(
  '/analyze-suggestions',
  authenticate,
  [
    body('storyId')
      .isMongoId()
      .withMessage('Invalid story ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const story = await Story.findById(req.body.storyId);

    if (!story) {
      throw ApiError.notFound('Story not found');
    }

    // Check if user is author or admin
    if (
      story.author.toString() !== req.userId &&
      req.user?.role !== 'admin'
    ) {
      throw ApiError.forbidden('Access denied');
    }

    // Generate suggestions (simplified version)
    const suggestions: string[] = [];
    const wordCount = story.content.split(/\s+/).length;

    // Length suggestions
    if (wordCount < 300) {
      suggestions.push('Consider expanding your story. Stories with 300+ words tend to perform better.');
    }

    // Title suggestions
    if (story.title.length < 20) {
      suggestions.push('Consider a more descriptive title to attract readers.');
    }

    // Tag suggestions
    if (!story.tags || story.tags.length < 3) {
      suggestions.push('Add more relevant tags to help readers discover your story.');
    }

    // Cover image
    if (!story.coverImage) {
      suggestions.push('Adding a cover image can significantly increase engagement.');
    }

    // Reading time
    if (story.readingTime < 2) {
      suggestions.push('Your story is quite short. Consider adding more content for better engagement.');
    }

    res.json({
      success: true,
      data: {
        wordCount,
        readingTime: story.readingTime,
        suggestions,
      },
    });
  })
);

export default router;

