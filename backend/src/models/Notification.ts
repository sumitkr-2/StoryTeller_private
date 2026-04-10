// =====================================================
// StoryTeller - Notification Model
// =====================================================

import mongoose, { Schema, Document, Model } from 'mongoose';

// =====================================================
// Types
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

// =====================================================
// Interface: INotificationDocument
// =====================================================
export interface INotificationDocument extends Document {
  type: NotificationType;
  recipient: mongoose.Types.ObjectId;
  sender?: mongoose.Types.ObjectId;
  story?: mongoose.Types.ObjectId;
  comment?: mongoose.Types.ObjectId;
  message?: string;
  data?: Record<string, unknown>;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;

  // Methods
  toJSON(): Record<string, unknown>;
}

// =====================================================
// Interface: INotificationModel
// =====================================================
export interface INotificationModel extends Model<INotificationDocument> {
  createNotification(
    type: NotificationType,
    recipientId: string,
    data: {
      sender?: string;
      story?: string;
      comment?: string;
      message?: string;
      data?: Record<string, unknown>;
    }
  ): Promise<INotificationDocument>;
}

// =====================================================
// Notification Schema
// =====================================================
const NotificationSchema = new Schema<INotificationDocument, INotificationModel>(
  {
    type: {
      type: String,
      required: true,
      enum: [
        'story_approved',
        'story_rejected',
        'story_published',
        'new_follower',
        'comment',
        'reply',
        'like',
        'mention',
        'admin_message',
        'ai_feedback',
        'story_featured',
      ],
      index: true,
    },
    recipient: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sender: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    story: {
      type: Schema.Types.ObjectId,
      ref: 'Story',
      default: null,
    },
    comment: {
      type: Schema.Types.ObjectId,
      ref: 'Comment',
      default: null,
    },
    message: {
      type: String,
      default: '',
    },
    data: {
      type: Schema.Types.Mixed,
      default: {},
    },
    isRead: {
      type: Boolean,
      default: false,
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
// Indexes
// =====================================================
NotificationSchema.index({ recipient: 1, isRead: 1 });
NotificationSchema.index({ recipient: 1, createdAt: -1 });
NotificationSchema.index({ sender: 1 });

// =====================================================
// Static Methods
// =====================================================

NotificationSchema.statics.createNotification = async function(
  type: NotificationType,
  recipientId: string,
  data: {
    sender?: string;
    story?: string;
    comment?: string;
    message?: string;
    data?: Record<string, unknown>;
  }
): Promise<INotificationDocument> {
  const notification = new this({
    type,
    recipient: recipientId,
    ...data,
  });
  
  return notification.save();
};

// =====================================================
// Instance Methods
// =====================================================

// Get notification message based on type
NotificationSchema.methods.getMessage = function(): string {
  const messages: Record<NotificationType, string> = {
    story_approved: 'Your story has been approved!',
    story_rejected: 'Your story has been rejected.',
    story_published: 'Your story has been published!',
    new_follower: 'started following you',
    comment: 'commented on your story',
    reply: 'replied to your comment',
    like: 'liked your story',
    mention: 'mentioned you in a comment',
    admin_message: 'You have a new message from admin',
    ai_feedback: 'AI has reviewed your story',
    story_featured: 'Your story has been featured!',
  };
  
  return messages[this.type] || 'You have a new notification';
};

// =====================================================
// Export Model
// =====================================================
const Notification = mongoose.model<INotificationDocument, INotificationModel>('Notification', NotificationSchema);

export default Notification;

