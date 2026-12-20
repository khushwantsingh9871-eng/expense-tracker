import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Verifies the HTTP-only JWT cookie and attaches the authenticated user to req.user.
 * Rejects requests without a valid token or pointing to a deleted user.
 */
export const protect = async (req, res, next) => {
  try {
    const token = req.cookies?.token;

    if (!token) {
      const error = new Error('Authentication required. Please log in.');
      error.statusCode = 401;
      return next(error);
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET environment variable is not configured.');
    }

    const decoded = jwt.verify(token, jwtSecret);
    const user = await User.findById(decoded.userId).select('-password');

    if (!user) {
      const error = new Error('User belonging to this token no longer exists.');
      error.statusCode = 401;
      return next(error);
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      error.statusCode = 401;
    }
    next(error);
  }
};
