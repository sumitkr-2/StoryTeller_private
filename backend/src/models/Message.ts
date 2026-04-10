// =====================================================
// StoryTeller - Message Model
// =====================================================

import mongoose, { Schema, Document, Model } from 'mongoose';

// =====================================================
// Interface: IMessageDocument
// =====================================================
export interface IMessageDocument extends Document {
  sender: mongoose.Types.ObjectId;
  recipient: mongoose.Types.ObjectId;
  content: string;
  isRead: boolean;
  conversationId: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;

  // Methods
  toJSON(): Record<string, unknown>;
}

// =====================================================
// Interface: IConversationDocument
// =====================================================
export interface IConversationDocument extends Document {
  participants: mongoose.Types.ObjectId[];
  lastMessage?: mongoose.Types.ObjectId;
  unreadCount: Record<string, number>;
  createdAt: Date;
  updatedAt: Date;
}

// =====================================================
// Interfaces: IMessageModel & IConversationModel
// =====================================================
export interface IMessageModel extends Model<IMessageDocument> {}
export interface IConversationModel extends Model<IConversationDocument> {}

// =====================================================
// Message Schema
// =====================================================
const MessageSchema = new Schema<IMessageDocument, IMessageModel>(
  {
    sender: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipient: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: [true, 'Message content is required'],
      trim: true,
      maxlength: [5000, 'Message cannot exceed 5000 characters'],
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: function(doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// =====================================================
// Conversation Schema
// =====================================================
const ConversationSchema = new Schema<IConversationDocument, IConversationModel>(
  {
    participants: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      validate: {
        validator: function(this: IConversationDocument, participants: mongoose.Types.ObjectId[]) {
          return participants.length === 2;
        },
        message: 'A conversation must have exactly 2 participants',
      },
    }],
    lastMessage: {
      type: Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
    unreadCount: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: function(doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// =====================================================
// Indexes
// =====================================================
MessageSchema.index({ sender: 1, createdAt: -1 });
MessageSchema.index({ recipient: 1, createdAt: -1 });
MessageSchema.index({ conversationId: 1, createdAt: -1 });

ConversationSchema.index({ participants: 1 });
ConversationSchema.index({ participants: 1, updatedAt: -1 });
ConversationSchema.index({ 'unreadCount': 1 });

// =====================================================
// Static Methods
// =====================================================

// Get or create conversation between two users
MessageSchema.statics.getOrCreateConversation = async function(
  userId1: string,
  userId2: string
): Promise<IConversationDocument> {
  let conversation = await this.findOne({
    participants: { $all: [userId1, userId2] },
  });
  
  if (!conversation) {
    conversation = await Conversation.create({
      participants: [userId1, userId2],
      unreadCount: {},
    });
  }
  
  return conversation;
};

// Get messages for a conversation
MessageSchema.statics.getConversationMessages = async function(
  conversationId: string,
  page: number = 1,
  limit: number = 50
) {
  const skip = (page - 1) * limit;
  
  const [messages, total] = await Promise.all([
    this.find({ conversationId })
      .populate('sender', 'username avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    this.countDocuments({ conversationId }),
  ]);

  return {
    messages: messages.reverse(),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// =====================================================
// Instance Methods
// =====================================================

// Mark message as read
MessageSchema.methods.markAsRead = async function(): Promise<void> {
  this.isRead = true;
  await this.save();
};

// Get unread count for a user in a conversation
ConversationSchema.methods.getUnreadCount = async function(
  userId: string
): Promise<number> {
  const count = this.unreadCount?.get(userId.toString()) || 0;
  return count;
};

// Increment unread count
ConversationSchema.methods.incrementUnreadCount = async function(
  userId: string
): Promise<void> {
  const current = this.unreadCount?.get(userId.toString()) || 0;
  if (!this.unreadCount) {
    this.unreadCount = new Map();
  }
  this.unreadCount.set(userId.toString(), current + 1);
  await this.save();
};

// Reset unread count
ConversationSchema.methods.resetUnreadCount = async function(
  userId: string
): Promise<void> {
  if (this.unreadCount) {
    this.unreadCount.set(userId.toString(), 0);
    await this.save();
  }
};

// =====================================================
// Export Models
// =====================================================
const Message = mongoose.model<IMessageDocument, IMessageModel>('Message', MessageSchema);
const Conversation = mongoose.model<IConversationDocument, IConversationModel>('Conversation', ConversationSchema);

export { Message, Conversation };

