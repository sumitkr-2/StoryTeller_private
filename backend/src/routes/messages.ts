// =====================================================
// StoryTeller - Message Routes
// =====================================================

import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import { Message, Conversation } from '../models/Message';
import User from '../models/User';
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
// @route   GET /api/messages/conversations
// @desc    Get user's conversations
// @access  Private
// =====================================================
router.get(
  '/conversations',
  authenticate,
  asyncHandler(async (req, res) => {
    const conversations = await Conversation.find({
      participants: req.userId,
    })
      .populate('participants', 'username avatar')
      .populate('lastMessage')
      .sort({ updatedAt: -1 })
      .lean();

    const conversationsWithUnread = conversations.map((conv) => ({
      ...conv,
      unreadCount: conv.unreadCount?.get(req.userId) || 0,
    }));

    res.json({
      success: true,
      data: { conversations: conversationsWithUnread },
    });
  })
);

// =====================================================
// @route   GET /api/messages/conversation/:userId
// @desc    Get or create conversation with a user
// @access  Private
// =====================================================
router.get(
  '/conversation/:userId',
  authenticate,
  [
    param('userId')
      .isMongoId()
      .withMessage('Invalid user ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { userId } = req.params;

    // Check if other user exists
    const otherUser = await User.findById(userId);
    if (!otherUser) {
      throw ApiError.notFound('User not found');
    }

    // Find existing conversation
    let conversation = await Conversation.findOne({
      participants: { $all: [req.userId, userId] },
    })
      .populate('participants', 'username avatar')
      .populate({
        path: 'lastMessage',
        populate: {
          path: 'sender',
          select: 'username avatar',
        },
      })
      .lean();

    if (!conversation) {
      // Create new conversation
      conversation = await Conversation.create({
        participants: [req.userId, userId],
        unreadCount: {},
      });
      
      await conversation.populate('participants', 'username avatar');
    }

    // Reset unread count for current user
    await Conversation.findByIdAndUpdate(conversation._id, {
      $set: { [`unreadCount.${req.userId}`]: 0 },
    });

    res.json({
      success: true,
      data: { conversation },
    });
  })
);

// =====================================================
// @route   GET /api/messages/:conversationId
// @desc    Get messages in a conversation
// @access  Private
// =====================================================
router.get(
  '/:conversationId',
  authenticate,
  [
    param('conversationId')
      .isMongoId()
      .withMessage('Invalid conversation ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { conversationId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    // Check if conversation exists and user is participant
    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.userId,
    });

    if (!conversation) {
      throw ApiError.notFound('Conversation not found');
    }

    const [messages, total] = await Promise.all([
      Message.find({ conversationId })
        .populate('sender', 'username avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Message.countDocuments({ conversationId }),
    ]);

    // Mark messages as read
    await Message.updateMany(
      {
        conversationId,
        sender: { $ne: req.userId },
        isRead: false,
      },
      { isRead: true }
    );

    // Reset unread count
    await Conversation.findByIdAndUpdate(conversationId, {
      $set: { [`unreadCount.${req.userId}`]: 0 },
    });

    res.json({
      success: true,
      data: {
        messages: messages.reverse(),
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
// @route   POST /api/messages
// @desc    Send a message
// @access  Private
// =====================================================
router.post(
  '/',
  authenticate,
  [
    body('recipientId')
      .isMongoId()
      .withMessage('Invalid recipient ID'),
    body('content')
      .trim()
      .isLength({ min: 1, max: 5000 })
      .withMessage('Message must be between 1 and 5000 characters'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const { recipientId, content } = req.body;

    // Check if recipient exists
    const recipient = await User.findById(recipientId);
    if (!recipient) {
      throw ApiError.notFound('Recipient not found');
    }

    // Get or create conversation
    let conversation = await Conversation.findOne({
      participants: { $all: [req.userId, recipientId] },
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [req.userId, recipientId],
        unreadCount: {},
      });
    }

    // Create message
    const message = new Message({
      sender: req.userId,
      recipient: recipientId,
      content,
      conversationId: conversation._id,
    });

    await message.save();

    // Update conversation
    await Conversation.findByIdAndUpdate(conversation._id, {
      lastMessage: message._id,
      $inc: { [`unreadCount.${recipientId}`]: 1 },
    });

    await message.populate('sender', 'username avatar');

    // TODO: Send real-time notification via Socket.io

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: { message },
    });
  })
);

// =====================================================
// @route   PUT /api/messages/:messageId/read
// @desc    Mark a message as read
// @access  Private
// =====================================================
router.put(
  '/:messageId/read',
  authenticate,
  [
    param('messageId')
      .isMongoId()
      .withMessage('Invalid message ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const message = await Message.findOne({
      _id: req.params.messageId,
      recipient: req.userId,
    });

    if (!message) {
      throw ApiError.notFound('Message not found');
    }

    message.isRead = true;
    await message.save();

    res.json({
      success: true,
      message: 'Message marked as read',
      data: { message },
    });
  })
);

// =====================================================
// @route   DELETE /api/messages/:messageId
// @desc    Delete a message
// @access  Private
// =====================================================
router.delete(
  '/:messageId',
  authenticate,
  [
    param('messageId')
      .isMongoId()
      .withMessage('Invalid message ID'),
  ],
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const message = await Message.findOne({
      _id: req.params.messageId,
      sender: req.userId,
    });

    if (!message) {
      throw ApiError.notFound('Message not found');
    }

    await message.deleteOne();

    res.json({
      success: true,
      message: 'Message deleted',
    });
  })
);

export default router;

