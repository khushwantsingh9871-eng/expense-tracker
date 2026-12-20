import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Generates a signed JWT containing only the user's database ID.
 */
const generateToken = (userId) => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }

  return jwt.sign({ userId }, jwtSecret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

/**
 * Returns shared cookie flags for setting and clearing the auth cookie consistently.
 */
const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: process.env.COOKIE_SAME_SITE || (isProduction ? 'none' : 'lax'),
    path: '/',
  };
};

/**
 * Attaches the signed JWT to an HTTP-only cookie.
 */
const setAuthCookie = (res, token) => {
  res.cookie('token', token, {
    ...getCookieOptions(),
    maxAge: COOKIE_MAX_AGE_MS,
  });
};

/**
 * Formats a Mongoose User document into a safe public user object.
 */
const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
});

/**
 * Helper to create an HTTP error with a specific status code.
 */
const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Registers a new user account, hashes the password via the User model hook,
 * and issues an HTTP-only JWT authentication cookie.
 * Route: POST /api/auth/register
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
      return next(createHttpError('Name must be between 2 and 60 characters.', 400));
    }

    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return next(createHttpError('Please provide a valid email address.', 400));
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return next(createHttpError('Password must be between 8 and 128 characters.', 400));
    }

    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return next(
        createHttpError('Password must contain at least one letter and one number.', 400)
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return next(createHttpError('An account with this email already exists.', 409));
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
    });

    const token = generateToken(user._id);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      user: formatUser(user),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Authenticates an existing user by email and password and issues an HTTP-only JWT cookie.
 * Route: POST /api/auth/login
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return next(createHttpError('Please provide a valid email address.', 400));
    }

    if (typeof password !== 'string' || password.length === 0) {
      return next(createHttpError('Password is required.', 400));
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return next(createHttpError('Invalid email or password.', 401));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(createHttpError('Invalid email or password.', 401));
    }

    const token = generateToken(user._id);
    setAuthCookie(res, token);

    res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      user: formatUser(user),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Clears the HTTP-only authentication cookie to log the user out.
 * Route: POST /api/auth/logout
 */
export const logout = (req, res) => {
  res.clearCookie('token', getCookieOptions());

  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
};

/**
 * Returns the currently authenticated user's profile derived strictly from the verified JWT.
 * Route: GET /api/auth/me
 */
export const getCurrentUser = (req, res) => {
  res.status(200).json({
    success: true,
    user: formatUser(req.user),
  });
};
