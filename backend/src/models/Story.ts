// =====================================================
// StoryTeller - Story Model
// =====================================================

import mongoose, { Schema, Document, Model } from 'mongoose';

// =====================================================
// Types and Interfaces
// =====================================================

export type StoryStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'published';
export type StoryVisibility = 'public' | 'private' | 'unlisted';
export type ContentRating = 'general' | 'teen' | 'mature' | 'adult';
export type StoryCategory = 
  | 'fantasy'
  | 'science-fiction'
  | 'biography'
  | 'real-life'
  | 'horror'
  | 'romance'
  | 'mystery'
  | 'thriller'
  | 'adventure'
  | 'comedy'
  | 'drama'
  | 'poetry'
  | 'non-fiction'
  | 'other';

// =====================================================
// Interface: IStoryDocument
// =====================================================
export interface IAIVerification {
  status: 'pending' | 'approved' | 'rejected' | 'needs_review';
  score: number;
  reasons: string[];
  feedback?: string;
  verifiedAt?: Date;
  model?: string;
}

export interface IStoryDocument extends Document {
  title: string;
  slug: string;
  content: string;
  excerpt?: string;
  coverImage?: string;
  author: mongoose.Types.ObjectId;
  category: StoryCategory;
  tags: string[];
  status: StoryStatus;
  visibility: StoryVisibility;
  contentRating: ContentRating;
  readingTime: number;
  wordCount: number;
  likes: mongoose.Types.ObjectId[];
  bookmarks: mongoose.Types.ObjectId[];
  commentsCount: number;
  views: number;
  aiVerification?: IAIVerification;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;

  // Methods
  calculateReadingTime(): number;
  generateSlug(): string;
  toJSON(): Record<string, unknown>;
}

// =====================================================
// Interface: IStoryModel
// =====================================================
export interface IStoryModel extends Model<IStoryDocument> {
  isTitleTakenByAuthor(title: string, authorId: string): Promise<boolean>;
}

// =====================================================
// Story Schema
// =====================================================
const StorySchema = new Schema<IStoryDocument, IStoryModel>(
  {
    title: {
      type: String,
      required: [true, 'Story title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    content: {
      type: String,
      required: [true, 'Story content is required'],
      minlength: [50, 'Content must be at least 50 characters'],
    },
    excerpt: {
      type: String,
      maxlength: [500, 'Excerpt cannot exceed 500 characters'],
    },
    coverImage: {
      type: String,
      default: '',
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: [
        'fantasy',
        'science-fiction',
        'biography',
        'real-life',
        'horror',
        'romance',
        'mystery',
        'thriller',
        'adventure',
        'comedy',
        'drama',
        'poetry',
        'non-fiction',
        'other',
      ],
    },
    tags: [{
      type: String,
      trim: true,
      maxlength: [30, 'Tag cannot exceed 30 characters'],
    }],
    status: {
      type: String,
      enum: ['draft', 'pending', 'approved', 'rejected', 'published'],
      default: 'draft',
      index: true,
    },
    visibility: {
      type: String,
      enum: ['public', 'private', 'unlisted'],
      default: 'public',
    },
    contentRating: {
      type: String,
      enum: ['general', 'teen', 'mature', 'adult'],
      default: 'general',
    },
    readingTime: {
      type: Number,
      default: 0,
    },
    wordCount: {
      type: Number,
      default: 0,
    },
    likes: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    bookmarks: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    commentsCount: {
      type: Number,
      default: 0,
    },
    views: {
      type: Number,
      default: 0,
    },
    aiVerification: {
      status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'needs_review'],
        default: 'pending',
      },
      score: {
        type: Number,
        min: 0,
        max: 100,
        default: 0,
      },
      reasons: [String],
      feedback: String,
      verifiedAt: Date,
      model: String,
    },
    publishedAt: {
      type: Date,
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
StorySchema.index({ title: 'text', content: 'text', tags: 'text' }); // Full-text search
StorySchema.index({ slug: 1 });
StorySchema.index({ author: 1, status: 1 });
StorySchema.index({ category: 1, status: 1 });
StorySchema.index({ tags: 1 });
StorySchema.index({ likes: 1 });
StorySchema.index({ views: 1 });
StorySchema.index({ createdAt: -1 });
StorySchema.index({ publishedAt: -1 });
StorySchema.index({ status: 1, createdAt: -1 });
StorySchema.index(
  { title: 1, author: 1 },
  { unique: true, partialFilterExpression: { status: { $ne: 'draft' } } }
);

// =====================================================
// Static Methods
// =====================================================
StorySchema.statics.isTitleTakenByAuthor = async function(
  title: string,
  authorId: string
): Promise<boolean> {
  const story = await this.findOne({
    title: { $regex: new RegExp(`^${title}$`, 'i') },
    author: authorId,
    status: { $ne: 'draft' },
  });
  return !!story;
};

// =====================================================
// Instance Methods
// =====================================================

// Calculate reading time based on word count
StorySchema.methods.calculateReadingTime = function(): number {
  const wordsPerMinute = 200; // Average reading speed
  const wordCount = this.wordCount || this.content.split(/\s+/).length;
  return Math.ceil(wordCount / wordsPerMinute);
};

// Generate URL-friendly slug
StorySchema.methods.generateSlug = function(): string {
  const baseSlug = this.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  
  const timestamp = Date.now().toString(36);
  return `${baseSlug}-${timestamp}`;
};

// Pre-save hook to calculate word count and reading time
StorySchema.pre('save', function(next) {
  if (this.isModified('content')) {
    // Calculate word count
    this.wordCount = this.content.split(/\s+/).filter(word => word.length > 0).length;
    
    // Calculate reading time
    this.readingTime = this.calculateReadingTime();
  }
  
  // Generate slug if not exists or title changed
  if (this.isModified('title') && !this.slug) {
    this.slug = this.generateSlug();
  }
  
  next();
});

// Virtual for like count
StorySchema.virtual('likesCount').get(function() {
  return this.likes.length;
});

// Virtual for bookmark count
StorySchema.virtual('bookmarksCount').get(function() {
  return this.bookmarks.length;
});

// =====================================================
// Export Model
// =====================================================
const Story = mongoose.model<IStoryDocument, IStoryModel>('Story', StorySchema);

export default Story;

