import express from 'express';
import {
  getAnalyticsSummary,
  getAnalyticsTrends,
  getAnalyticsCategories,
} from '../controllers/analyticsController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/summary', getAnalyticsSummary);
router.get('/trends', getAnalyticsTrends);
router.get('/categories', getAnalyticsCategories);

export default router;
