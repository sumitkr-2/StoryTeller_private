// =====================================================
// StoryTeller - Category Model
// =====================================================

import mongoose, { Schema, Document, Model } from 'mongoose';

// =====================================================
// Types
// =====================================================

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
// Interface: ICategoryDocument
// =====================================================
export interface ICategoryDocument extends Document {
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  color?: string;
  storyCount: number;
  isActive: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;

  // Methods
  toJSON(): Record<string, unknown>;
}

// =====================================================
// Interface: ICategoryModel
// =====================================================
export interface ICategoryModel extends Model<ICategoryDocument> {
  getDefaultCategories(): Promise<ICategoryDocument[]>;
}

// =====================================================
// Category Schema
// =====================================================
const CategorySchema = new Schema<ICategoryDocument, ICategoryModel>(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      unique: true,
      trim: true,
      maxlength: [50, 'Category name cannot exceed 50 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    icon: {
      type: String,
      default: '',
    },
    color: {
      type: String,
      default: '#3B82F6', // Default blue color
    },
    storyCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    order: {
      type: Number,
      default: 0,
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
CategorySchema.index({ slug: 1 });
CategorySchema.index({ isActive: 1, order: 1 });
CategorySchema.index({ name: 'text', description: 'text' });

// =====================================================
// Static Methods
// =====================================================

// Get default categories for initialization
CategorySchema.statics.getDefaultCategories = async function(): Promise<ICategoryDocument[]> {
  const defaultCategories = [
    {
      name: 'Fantasy',
      slug: 'fantasy',
      description: 'Magical worlds and mythical creatures',
      icon: '🏰',
      color: '#8B5CF6',
    },
    {
      name: 'Science Fiction',
      slug: 'science-fiction',
      description: 'Futuristic tales and technological wonders',
      icon: '🚀',
      color: '#10B981',
    },
    {
      name: 'Biography',
      slug: 'biography',
      description: 'Real stories about real people',
      icon: '📖',
      color: '#F59E0B',
    },
    {
      name: 'Real Life',
      slug: 'real-life',
      description: 'True stories and personal experiences',
      icon: '✨',
      color: '#EC4899',
    },
    {
      name: 'Horror',
      slug: 'horror',
      description: 'Chilling tales to send shivers down your spine',
      icon: '👻',
      color: '#1F2937',
    },
    {
      name: 'Romance',
      slug: 'romance',
      description: 'Love stories and heartwarming tales',
      icon: '💕',
      color: '#F43F5E',
    },
    {
      name: 'Mystery',
      slug: 'mystery',
      description: 'Whodunits and investigative stories',
      icon: '🔍',
      color: '#6366F1',
    },
    {
      name: 'Thriller',
      slug: 'thriller',
      description: 'Suspenseful and gripping narratives',
      icon: '😱',
      color: '#DC2626',
    },
    {
      name: 'Adventure',
      slug: 'adventure',
      description: 'Exciting journeys and epic quests',
      icon: '⚔️',
      color: '#059669',
    },
    {
      name: 'Comedy',
      slug: 'comedy',
      description: 'Humor and light-hearted stories',
      icon: '😂',
      color: '#FBBF24',
    },
    {
      name: 'Drama',
      slug: 'drama',
      description: 'Emotional and character-driven stories',
      icon: '🎭',
      color: '#DB2777',
    },
    {
      name: 'Poetry',
      slug: 'poetry',
      description: 'Verse and poetic expressions',
      icon: '✒️',
      color: '#9333EA',
    },
    {
      name: 'Non-Fiction',
      slug: 'non-fiction',
      description: 'Educational and informative content',
      icon: '📚',
      color: '#0EA5E9',
    },
    {
      name: 'Other',
      slug: 'other',
      description: 'Stories that don\'t fit other categories',
      icon: '📝',
      color: '#6B7280',
    },
  ];

  return defaultCategories;
};

// Initialize default categories if none exist
CategorySchema.statics.initializeDefaultCategories = async function(): Promise<void> {
  const count = await this.countDocuments();
  if (count === 0) {
    const defaultCategories = await this.getDefaultCategories();
    await this.insertMany(defaultCategories);
    console.log('✅ Default categories initialized');
  }
};

// =====================================================
// Instance Methods
// =====================================================

// Generate slug from name
CategorySchema.methods.generateSlug = function(): string {
  return this.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
};

// Increment story count
CategorySchema.methods.incrementStoryCount = async function(): Promise<void> {
  this.storyCount += 1;
  await this.save();
};

// Decrement story count
CategorySchema.methods.decrementStoryCount = async function(): Promise<void> {
  this.storyCount = Math.max(0, this.storyCount - 1);
  await this.save();
};

// =====================================================
// Export Model
// =====================================================
const Category = mongoose.model<ICategoryDocument, ICategoryModel>('Category', CategorySchema);

export default Category;

