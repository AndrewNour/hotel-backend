const express = require('express');
const router = express.Router();
const {
  getFinanceSummary,
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getAdminNotifications,
  markNotificationsRead,
} = require('../controllers/financeController');
const { protect } = require('../middlewares/auth');
const { authorizeRoles } = require('../middlewares/role');

router.use(protect, authorizeRoles('admin', 'staff'));

router.get('/summary', getFinanceSummary);
router.get('/transactions', getTransactions);
router.post('/transactions', createTransaction);
router.patch('/transactions/:id', updateTransaction);
router.delete('/transactions/:id', deleteTransaction);
router.get('/notifications', getAdminNotifications);
router.patch('/notifications/read-all', markNotificationsRead);

module.exports = router;
