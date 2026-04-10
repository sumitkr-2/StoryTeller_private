// =====================================================
// StoryTeller - Shared Types
// =====================================================

// =====================================================
// USER TYPES
// =====================================================

export type UserRole = 'user' | 'admin' | 'moderator';

export type UserStatus = 'active' | 'inactive' | 'banned' | 'pending';

export interface IUser {
  _id: string;
  username: string;
  email: string;
  password?: string;
  avatar?: string;
  bio?: string;
  role: UserRole;
  status: UserStatus;
  followers: string[];
  following: string[];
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
  createdAt: Date;
  updatedAt: Date;
}

export interface RegisterDTO {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface LoginDTO {
  email: string;
  password: string;
}

export interface UpdateProfileDTO {
  username?: string;
  bio?: string;
  avatar?: string;
  socialLinks?: {
    website?: string;
    twitter?: string;
    linkedin?: string;
    instagram?: string;
  };
  notificationSettings?: {
    emailNotifications?: boolean;
    pushNotifications?: boolean;
    storyNotifications?: boolean;
    commentNotifications?: boolean;
    followNotifications?: boolean;
  };
}

// =====================================================
// STORY TYPES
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

export interface IStory {
  _id: string;
  title: string;
  slug: string;
  content: string;
  excerpt?: string;
  coverImage?: string;
  author: IUser | string;
  category: StoryCategory;
  tags: string[];
  status: StoryStatus;
  visibility: StoryVisibility;
  contentRating: ContentRating;
  readingTime: number;
  wordCount: number;
  likes: string[];
  bookmarks: string[];
  commentsCount: number;
  views: number;
  aiVerification?: {
    status: 'pending' | 'approved' | 'rejected' | 'needs_review';
    score: number;
    reasons: string[];
    feedback?: string;
    verifiedAt?: Date;
    model?: string;
  };
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateStoryDTO {
  title: string;
  content: string;
  excerpt?: string;
  coverImage?: string;
  category: StoryCategory;
  tags: string[];
  visibility?: StoryVisibility;
  contentRating?: ContentRating;
}

export interface UpdateStoryDTO extends Partial<CreateStoryDTO> {
  status?: StoryStatus;
}

export interface StoryFilters {
  category?: StoryCategory;
  status?: StoryStatus;
  author?: string;
  tags?: string[];
  search?: string;
  sortBy?: 'createdAt' | 'likes' | 'views' | 'readingTime';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

// =====================================================
// COMMENT TYPES
// =====================================================

export interface IComment {
  _id: string;
  content: string;
  author: IUser | string;
  story: IStory | string;
  parentComment?: IComment | string;
  likes: string[];
  replies?: IComment[];
  repliesCount: number;
  isEdited: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCommentDTO {
  content: string;
  storyId: string;
  parentCommentId?: string;
}

// =====================================================
// NOTIFICATION TYPES
// =====================================================

export type NotificationType = 
  | 'story_approved'
  | 'story_rejected'
  | 'story_published'
  | 'new_follower'
  | 'comment'
  | 'reply'
  | 'like'
  | 'mention'
  | 'admin_message'
  | 'ai_feedback'
  | 'story_featured';

export interface INotification {
  _id: string;
  type: NotificationType;
  recipient: IUser | string;
  sender?: IUser | string;
  story?: IStory | string;
  comment?: IComment | string;
  message?: string;
  data?: Record<string, any>;
  isRead: boolean;
  createdAt: Date;
}

// =====================================================
// MESSAGE TYPES
// =====================================================

export interface IMessage {
  _id: string;
  sender: IUser | string;
  recipient: IUser | string;
  content: string;
  isRead: boolean;
  createdAt: Date;
}

export interface Conversation {
  _id: string;
  participants: IUser[];
  lastMessage: IMessage;
  unreadCount: number;
  updatedAt: Date;
}

// =====================================================
// CATEGORY TYPES
// =====================================================

export interface ICategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  color?: string;
  storyCount?: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// =====================================================
// API RESPONSE TYPES
// =====================================================

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// =====================================================
// AUTH TYPES
// =====================================================

export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export interface AuthResponse {
  user: IUser;
  accessToken: string;
  refreshToken: string;
}

// =====================================================
// AI VERIFICATION TYPES
// =====================================================

export interface AIVerificationRequest {
  storyId: string;
  content: string;
  title: string;
  category: StoryCategory;
}

export interface AIVerificationResponse {
  status: 'approved' | 'rejected' | 'needs_review';
  score: number;
  reasons: string[];
  feedback?: string;
  suggestions?: string[];
}

// =====================================================
// ANALYTICS TYPES
// =====================================================

export interface AnalyticsData {
  totalUsers: number;
  totalStories: number;
  totalViews: number;
  totalLikes: number;
  totalComments: number;
  storiesByCategory: Record<StoryCategory, number>;
  usersGrowth: { date: string; count: number }[];
  storiesGrowth: { date: string; count: number }[];
  topStories: IStory[];
  topAuthors: { user: IUser; storiesCount: number; totalViews: number }[];
}

// =====================================================
// SOCKET EVENT TYPES
// =====================================================

export interface SocketEvents {
  // Connection
  'user:connect': (userId: string) => void;
  'user:disconnect': () => void;
  
  // Notifications
  'notification:new': (notification: INotification) => void;
  'notification:read': (notificationId: string) => void;
  
  // Messages
  'message:send': (message: IMessage) => void;
  'message:new': (message: IMessage) => void;
  
  // Stories
  'story:update': (story: IStory) => void;
  'story:status': (data: { storyId: string; status: StoryStatus }) => void;
}

// =====================================================
// ERROR TYPES
// =====================================================

export interface ValidationError {
  field: string;
  message: string;
}

export interface ApiError {
  statusCode: number;
  message: string;
  errors?: ValidationError[];
}

// =====================================================
// UTILITY TYPES
// =====================================================

export type PartialWithRequired<T, K extends keyof T> = Partial<T> & Required<Pick<T, K>>;

export type Populated<T, K extends keyof T> = Omit<T, K> & { [P in K]: any };

export type AsyncResponse<T> = Promise<ApiResponse<T>>;

