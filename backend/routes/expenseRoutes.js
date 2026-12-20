import express from 'express';
import {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
} from '../controllers/expenseController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Every expense endpoint requires a verified authenticated user
router.use(protect);

router.route('/').post(createExpense).get(getExpenses);
router.route('/:id').get(getExpenseById).put(updateExpense).delete(deleteExpense);

export default router;
