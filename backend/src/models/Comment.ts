// =====================================================
// StoryTeller - Comment Model
// =====================================================

import mongoose, { Schema, Document, Model } from 'mongoose';

// =====================================================
// Interface: ICommentDocument
// =====================================================
export interface ICommentDocument extends Document {
  content: string;
  author: mongoose.Types.ObjectId;
  story: mongoose.Types.ObjectId;
  parentComment?: mongoose.Types.ObjectId;
  likes: mongoose.Types.ObjectId[];
  replies: mongoose.Types.ObjectId[];
  repliesCount: number;
  isEdited: boolean;
  createdAt: Date;
  updatedAt: Date;

  // Methods
  toJSON(): Record<string, unknown>;
}

// =====================================================
// Interface: ICommentModel
// =====================================================
export interface ICommentModel extends Model<ICommentDocument> {}

// =====================================================
// Comment Schema
// =====================================================
const CommentSchema = new Schema<ICommentDocument, ICommentModel>(
  {
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      minlength: [1, 'Comment cannot be empty'],
      maxlength: [5000, 'Comment cannot exceed 5000 characters'],
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    story: {
      type: Schema.Types.ObjectId,
      ref: 'Story',
      required: true,
      index: true,
    },
    parentComment: {
      type: Schema.Types.ObjectId,
      ref: 'Comment',
      default: null,
    },
    likes: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    replies: [{
      type: Schema.Types.ObjectId,
      ref: 'Comment',
    }],
    repliesCount: {
      type: Number,
      default: 0,
    },
    isEdited: {
      type: Boolean,
      default: false,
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
CommentSchema.index({ story: 1, createdAt: -1 });
CommentSchema.index({ author: 1 });
CommentSchema.index({ parentComment: 1 });
CommentSchema.index(
  { story: 1, parentComment: 1, createdAt: -1 }
);

// =====================================================
// Instance Methods
// =====================================================

// Check if user has liked this comment
CommentSchema.methods.isLikedBy = function(userId: string): boolean {
  return this.likes.some((like: mongoose.Types.ObjectId) => like.toString() === userId);
};

// Virtual for like count
CommentSchema.virtual('likesCount').get(function() {
  return this.likes.length;
});

// =====================================================
// Pre-save Hooks
// =====================================================

// Update repliesCount before saving
CommentSchema.pre('save', function(next) {
  if (this.isModified('replies')) {
    this.repliesCount = this.replies.length;
  }
  next();
});

// =====================================================
// Static Methods
// =====================================================

// Get comments for a story (with pagination)
CommentSchema.statics.getStoryComments = async function(
  storyId: string,
  page: number = 1,
  limit: number = 20
) {
  const skip = (page - 1) * limit;
  
  const [comments, total] = await Promise.all([
    this.find({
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
        options: { limit: 3 }, // Get only first 3 replies
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    this.countDocuments({
      story: storyId,
      parentComment: null,
    }),
  ]);

  return {
    comments,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// =====================================================
// Export Model
// =====================================================
const Comment = mongoose.model<ICommentDocument, ICommentModel>('Comment', CommentSchema);

export default Comment;

