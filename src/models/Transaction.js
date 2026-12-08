const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      unique: true,
      sparse: true,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: true,
    },
    category: {
      type: String,
      enum: [
        'room_booking',
        'dining',
        'spa',
        'events',
        'other_income',
        'salaries',
        'maintenance',
        'utilities',
        'supplies',
        'marketing',
        'taxes',
        'other_expense',
      ],
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    descriptionAr: {
      type: String,
      trim: true,
      default: '',
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['credit_card', 'cash', 'bank_transfer', 'online'],
      default: 'credit_card',
    },
    status: {
      type: String,
      enum: ['paid', 'pending', 'refunded'],
      default: 'paid',
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    transactionDate: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

transactionSchema.pre('save', function (next) {
  if (!this.invoiceNumber) {
    const prefix = this.type === 'income' ? 'INV' : 'EXP';
    const rand = Math.floor(100000 + Math.random() * 900000);
    this.invoiceNumber = `${prefix}-${rand}`;
  }
  next();
});

module.exports = mongoose.model('Transaction', transactionSchema);
