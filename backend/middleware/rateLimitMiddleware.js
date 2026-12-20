import rateLimit from 'express-rate-limit';

/**
 * Creates a configurable rate limiter returning consistent JSON errors.
 */
const createLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });

// Strict rate limiter for login and registration endpoints to mitigate brute-force attempts
export const authRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again after 15 minutes.',
});

// Rate limiter for AI assistant endpoints to protect API quota and server resources
export const aiRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many AI assistant requests. Please wait a few minutes before trying again.',
});
