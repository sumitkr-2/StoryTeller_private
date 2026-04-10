// =====================================================
// StoryTeller - Error Handler Middleware
// =====================================================

import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import config from '../config';

// Custom error interface
export interface CustomError extends Error {
  statusCode?: number;
  errors?: { field: string; message: string }[];
  code?: number;
}

// =====================================================
// Not Found Handler (404)
// =====================================================
export const notFoundHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const error = new Error(`Route not found: ${req.originalUrl}`) as CustomError;
  error.statusCode = 404;
  next(error);
};

// =====================================================
// Global Error Handler
// =====================================================
export const errorHandler = (
  err: CustomError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors = err.errors;

  // Handle Mongoose validation error
  if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    errors = Object.values(err.errors).map((e: any) => ({
      field: e.path,
      message: e.message,
    }));
    message = 'Validation Error';
  }

  // Handle Mongoose CastError (invalid ObjectId)
  if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Handle duplicate key error
  if ((err as any).code === 11000) {
    statusCode = 400;
    const field = Object.keys((err as any).keyValue)[0];
    message = `${field} already exists`;
    errors = [{ field, message: `${field} is already taken` }];
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }

  // Handle rate limit errors
  if (err.name === 'TooManyRequestsError') {
    statusCode = 429;
    message = 'Too many requests, please try again later';
  }

  // Log error in development
  if (config.isDev) {
    console.error(`
    ╔═══════════════════════════════════════════════════════╗
    ║                    ERROR DETECTED                      ║
    ╠═══════════════════════════════════════════════════════╣
    ║  Status Code: ${statusCode}
    ║  Message: ${message}
    ║  Stack: ${err.stack?.substring(0, 200)}
    ╚═══════════════════════════════════════════════════════╝
    `);
  } else {
    // Log error in production (without stack trace)
    console.error(`Error: ${message}`);
  }

  // Send response
  res.status(statusCode).json({
    success: false,
    message,
    errors: errors || undefined,
    ...(config.isDev && { stack: err.stack }),
  });
};

// =====================================================
// Async Handler Wrapper
// =====================================================
// Wrapper to catch async errors and pass to error handler
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// =====================================================
// API Error Class
// =====================================================
export class ApiError extends Error {
  statusCode: number;
  errors?: { field: string; message: string }[];

  constructor(
    statusCode: number,
    message: string,
    errors?: { field: string; message: string }[]
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.name = 'ApiError';
  }

  static badRequest(message: string, errors?: { field: string; message: string }[]): ApiError {
    return new ApiError(400, message, errors);
  }

  static unauthorized(message: string = 'Unauthorized'): ApiError {
    return new ApiError(401, message);
  }

  static forbidden(message: string = 'Forbidden'): ApiError {
    return new ApiError(403, message);
  }

  static notFound(message: string = 'Resource not found'): ApiError {
    return new ApiError(404, message);
  }

  static internal(message: string = 'Internal server error'): ApiError {
    return new ApiError(500, message);
  }
}

