// =====================================================
// StoryTeller - Authentication Middleware
// =====================================================

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { IUserDocument } from '../models/User';
import config from '../config';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: IUserDocument;
      userId?: string;
    }
  }
}

// =====================================================
// Interface: AuthRequest
// =====================================================
export interface AuthRequest extends Request {
  user?: IUserDocument;
  userId?: string;
}

// =====================================================
// Verify JWT Token
// =====================================================
export const authenticate = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  try {
    // Get token from header
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.',
      });
      return;
    }

    const token = authHeader.split(' ')[1];

    // Verify token
    const decoded = jwt.verify(token, config.jwt.secret) as {
      userId: string;
      email: string;
      role: string;
    };

    // Attach user ID to request
    req.userId = decoded.userId;
    req.user = {
      _id: decoded.userId,
      role: decoded.role as 'user' | 'admin' | 'moderator',
    } as IUserDocument;

    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        success: false,
        message: 'Token expired',
      });
      return;
    }
    
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        message: 'Invalid token',
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: 'Authentication failed',
    });
  }
};

// =====================================================
// Optional Authentication (doesn't fail if no token)
// =====================================================
export const optionalAuth = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    
    if (!token) {
      return next();
    }

    const decoded = jwt.verify(token, config.jwt.secret) as {
      userId: string;
      email: string;
      role: string;
    };

    req.userId = decoded.userId;
    req.user = {
      _id: decoded.userId,
      role: decoded.role as 'user' | 'admin' | 'moderator',
    } as IUserDocument;

    next();
  } catch (error) {
    // If token is invalid, continue without user
    next();
  }
};

// =====================================================
// Check User Role
// =====================================================
export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: 'Access denied. Insufficient permissions.',
      });
      return;
    }

    next();
  };
};

// =====================================================
// Generate JWT Token
// =====================================================
export const generateToken = (user: IUserDocument): string => {
  const payload = {
    userId: user._id,
    email: user.email,
    role: user.role,
  };

  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
};

// =====================================================
// Generate Refresh Token
// =====================================================
export const generateRefreshToken = (user: IUserDocument): string => {
  const payload = {
    userId: user._id,
  };

  return jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn,
  });
};

// =====================================================
// Verify Refresh Token
// =====================================================
export const verifyRefreshToken = (token: string): { userId: string } | null => {
  try {
    return jwt.verify(token, config.jwt.refreshSecret) as { userId: string };
  } catch (error) {
    return null;
  }
};

