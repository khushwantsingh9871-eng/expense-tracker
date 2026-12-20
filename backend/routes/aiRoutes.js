import express from 'express';
import { handleAiChat } from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';
import { aiRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

router.use(protect);
router.post('/chat', aiRateLimiter, handleAiChat);

export default router;
