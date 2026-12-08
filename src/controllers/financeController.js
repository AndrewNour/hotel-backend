const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');

// GET /api/finance/summary (Admin — Complete Financial System KPIs, Monthly P&L & Category Breakdown)
const getFinanceSummary = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.fromDate || req.query.toDate) {
      filter.transactionDate = {};
      if (req.query.fromDate) filter.transactionDate.$gte = new Date(req.query.fromDate);
      if (req.query.toDate) {
        const end = new Date(req.query.toDate);
        end.setHours(23, 59, 59, 999);
        filter.transactionDate.$lte = end;
      }
    }

    const transactions = await Transaction.find(filter).sort({ transactionDate: 1 });

    let totalRevenue = 0;
    let totalExpenses = 0;
    let totalTaxes = 0;
    let pendingReceivables = 0;
    let refundedAmount = 0;

    const incomeByCategory = {};
    const expenseByCategory = {};
    const monthlyMap = {};
    const paymentMethodsMap = {};

    transactions.forEach((tx) => {
      const amount = tx.amount || 0;
      const tax = tx.taxAmount || 0;

      if (tx.status === 'refunded') {
        refundedAmount += amount;
        return;
      }

      if (tx.type === 'income') {
        if (tx.status === 'paid') {
          totalRevenue += amount;
          totalTaxes += tax;
        } else if (tx.status === 'pending') {
          pendingReceivables += amount;
        }
        incomeByCategory[tx.category] = (incomeByCategory[tx.category] || 0) + amount;
      } else {
        totalExpenses += amount;
        expenseByCategory[tx.category] = (expenseByCategory[tx.category] || 0) + amount;
      }

      paymentMethodsMap[tx.paymentMethod] = (paymentMethodsMap[tx.paymentMethod] || 0) + amount;

      const d = new Date(tx.transactionDate || tx.createdAt);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { month: monthKey, income: 0, expense: 0, profit: 0 };
      }
      if (tx.type === 'income' && tx.status === 'paid') {
        monthlyMap[monthKey].income += amount;
      } else if (tx.type === 'expense') {
        monthlyMap[monthKey].expense += amount;
      }
      monthlyMap[monthKey].profit =
        Math.round((monthlyMap[monthKey].income - monthlyMap[monthKey].expense) * 100) / 100;
    });

    const netProfit = Math.round((totalRevenue - totalExpenses) * 100) / 100;
    const profitMargin = totalRevenue > 0 ? +((netProfit / totalRevenue) * 100).toFixed(1) : 0;

    res.json({
      success: true,
      data: {
        kpis: {
          totalRevenue: Math.round(totalRevenue * 100) / 100,
          totalExpenses: Math.round(totalExpenses * 100) / 100,
          netProfit,
          profitMargin,
          totalTaxes: Math.round(totalTaxes * 100) / 100,
          pendingReceivables: Math.round(pendingReceivables * 100) / 100,
          refundedAmount: Math.round(refundedAmount * 100) / 100,
          transactionsCount: transactions.length,
        },
        incomeByCategory: Object.entries(incomeByCategory).map(([category, amount]) => ({
          category,
          amount: Math.round(amount * 100) / 100,
        })),
        expenseByCategory: Object.entries(expenseByCategory).map(([category, amount]) => ({
          category,
          amount: Math.round(amount * 100) / 100,
        })),
        paymentMethods: Object.entries(paymentMethodsMap).map(([method, amount]) => ({
          method,
          amount: Math.round(amount * 100) / 100,
        })),
        monthlyCashflow: Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month)),
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/finance/transactions (Paginated Ledger — also supports export=all for PDF/Excel)
const getTransactions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.type && req.query.type !== 'all') filter.type = req.query.type;
    if (req.query.category && req.query.category !== 'all') filter.category = req.query.category;
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.paymentMethod && req.query.paymentMethod !== 'all') {
      filter.paymentMethod = req.query.paymentMethod;
    }

    if (req.query.fromDate || req.query.toDate) {
      filter.transactionDate = {};
      if (req.query.fromDate) filter.transactionDate.$gte = new Date(req.query.fromDate);
      if (req.query.toDate) {
        const end = new Date(req.query.toDate);
        end.setHours(23, 59, 59, 999);
        filter.transactionDate.$lte = end;
      }
    }

    if (req.query.search) {
      const regex = new RegExp(req.query.search, 'i');
      filter.$or = [
        { invoiceNumber: regex },
        { description: regex },
        { descriptionAr: regex },
        { category: regex },
      ];
    }

    if (req.query.exportAll === 'true') {
      const allData = await Transaction.find(filter)
        .populate('bookingId', 'bookingCode guestName')
        .sort({ transactionDate: -1 });
      return res.json({ success: true, data: allData });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 8));
    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .populate('bookingId', 'bookingCode guestName')
        .sort({ transactionDate: -1 })
        .skip(skip)
        .limit(limit),
      Transaction.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: transactions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/finance/transactions (Add Income or Expense Entry)
const createTransaction = async (req, res, next) => {
  try {
    const {
      type,
      category,
      description,
      descriptionAr,
      amount,
      taxAmount = 0,
      paymentMethod = 'credit_card',
      status = 'paid',
      transactionDate,
    } = req.body;

    if (!type || !category || !description || amount === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Type, category, description, and amount are required',
      });
    }

    const tx = await Transaction.create({
      type,
      category,
      description: description.trim(),
      descriptionAr: descriptionAr ? descriptionAr.trim() : description.trim(),
      amount: Number(amount),
      taxAmount: Number(taxAmount) || 0,
      paymentMethod,
      status,
      createdBy: req.user._id,
      transactionDate: transactionDate ? new Date(transactionDate) : new Date(),
    });

    res.status(201).json({ success: true, data: tx });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/finance/transactions/:id
const updateTransaction = async (req, res, next) => {
  try {
    const tx = await Transaction.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!tx) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }
    res.json({ success: true, data: tx });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/finance/transactions/:id
const deleteTransaction = async (req, res, next) => {
  try {
    const tx = await Transaction.findByIdAndDelete(req.params.id);
    if (!tx) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }
    res.json({ success: true, message: 'Transaction deleted' });
  } catch (error) {
    next(error);
  }
};

// GET /api/finance/notifications (Admin notifications feed)
const getAdminNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ recipientRole: { $in: ['admin', 'all'] } })
      .sort({ createdAt: -1 })
      .limit(20);
    const unreadCount = await Notification.countDocuments({
      recipientRole: { $in: ['admin', 'all'] },
      isRead: false,
    });
    res.json({ success: true, data: notifications, unreadCount });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/finance/notifications/read-all
const markNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ recipientRole: { $in: ['admin', 'all'] }, isRead: false }, { isRead: true });
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFinanceSummary,
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getAdminNotifications,
  markNotificationsRead,
};
