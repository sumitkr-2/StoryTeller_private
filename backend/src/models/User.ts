// =====================================================
// StoryTeller - User Model
// =====================================================

import mongoose, { Schema, Document, Model } from 'mongoose';
import bcrypt from 'bcryptjs';
import config from '../config';

// =====================================================
// Interface: IUserDocument
// =====================================================
export interface IUserDocument extends Document {
  username: string;
  email: string;
  password?: string;
  avatar?: string;
  bio?: string;
  role: 'user' | 'admin' | 'moderator';
  status: 'active' | 'inactive' | 'banned' | 'pending';
  followers: mongoose.Types.ObjectId[];
  following: mongoose.Types.ObjectId[];
  socialLinks?: {
    website?: string;
    twitter?: string;
    linkedin?: string;
    instagram?: string;
  };
  stats?: {
    storiesCount: number;
    followersCount: number;
    followingCount: number;
    likesCount: number;
  };
  notificationSettings?: {
    emailNotifications: boolean;
    pushNotifications: boolean;
    storyNotifications: boolean;
    commentNotifications: boolean;
    followNotifications: boolean;
  };
  isVerified: boolean;
  lastLogin?: Date;
  createdAt: Date;
  updatedAt: Date;

  // Methods
  comparePassword(candidatePassword: string): Promise<boolean>;
  toJSON(): Omit<IUserDocument, 'password'>;
}

// =====================================================
// Interface: IUserModel
// =====================================================
export interface IUserModel extends Model<IUserDocument> {
  isEmailTaken(email: string, excludeUserId?: string): Promise<boolean>;
  isUsernameTaken(username: string, excludeUserId?: string): Promise<boolean>;
}

// =====================================================
// User Schema
// =====================================================
const UserSchema = new Schema<IUserDocument, IUserModel>(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username cannot exceed 30 characters'],
      match: [/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // Don't include password in queries by default
    },
    avatar: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      maxlength: [500, 'Bio cannot exceed 500 characters'],
      default: '',
    },
    role: {
      type: String,
      enum: ['user', 'admin', 'moderator'],
      default: 'user',
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'banned', 'pending'],
      default: 'pending',
    },
    followers: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    following: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    socialLinks: {
      website: String,
      twitter: String,
      linkedin: String,
      instagram: String,
    },
    stats: {
      storiesCount: { type: Number, default: 0 },
      followersCount: { type: Number, default: 0 },
      followingCount: { type: Number, default: 0 },
      likesCount: { type: Number, default: 0 },
    },
    notificationSettings: {
      emailNotifications: { type: Boolean, default: true },
      pushNotifications: { type: Boolean, default: true },
      storyNotifications: { type: Boolean, default: true },
      commentNotifications: { type: Boolean, default: true },
      followNotifications: { type: Boolean, default: true },
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    lastLogin: {
      type: Date,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: function(doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// =====================================================
// Indexes
// =====================================================
UserSchema.index({ email: 1 });
UserSchema.index({ username: 1 });
UserSchema.index({ role: 1 });
UserSchema.index({ status: 1 });
UserSchema.index({ createdAt: -1 });

// =====================================================
// Static Methods
// =====================================================
UserSchema.statics.isEmailTaken = async function(
  email: string,
  excludeUserId?: string
): Promise<boolean> {
  const user = await this.findOne({ email, _id: { $ne: excludeUserId } });
  return !!user;
};

UserSchema.statics.isUsernameTaken = async function(
  username: string,
  excludeUserId?: string
): Promise<boolean> {
  const user = await this.findOne({ username, _id: { $ne: excludeUserId } });
  return !!user;
};

// =====================================================
// Instance Methods
// =====================================================

// Hash password before saving
UserSchema.pre('save', async function(next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password') || !this.password) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(config.jwt.bcryptSaltRounds || 10);
    const hashedPassword = await bcrypt.hash(this.password, salt);
    this.password = hashedPassword;
    next();
  } catch (error: any) {
    next(error);
  }
});

// Compare password method
UserSchema.methods.comparePassword = async function(
  candidatePassword: string
): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

// Update stats method
UserSchema.methods.updateStats = async function(): Promise<void> {
  const Story = mongoose.model('Story');
  
  const storiesCount = await Story.countDocuments({ author: this._id, status: 'published' });
  const followersCount = this.followers.length;
  const followingCount = this.following.length;
  
  // Calculate total likes on user's stories
  const totalLikes = await Story.aggregate([
    { $match: { author: this._id } },
    { $group: { _id: null, total: { $sum: { $size: '$likes' } } } },
  ]);

  this.stats = {
    storiesCount,
    followersCount,
    followingCount,
    likesCount: totalLikes[0]?.total || 0,
  };
};

// =====================================================
// Export Model
// =====================================================
const User = mongoose.model<IUserDocument, IUserModel>('User', UserSchema);

export default User;

