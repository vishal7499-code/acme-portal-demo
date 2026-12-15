import mongoose from 'mongoose';
import { PAY_MODES } from './Payment.js';

const { ObjectId } = mongoose.Schema.Types;

// Fee payments are already income (Payment model). These are all OTHER income and expenses.
export const EXPENSE_CATEGORIES = [
  'Rent', 'Electricity', 'Internet & phone', 'Salary', 'Stationery & printing', 'Computer repair & maintenance',
  'Exam & certificate (university)', 'Advertising', 'Tea & refreshments', 'Cleaning', 'Other',
];
export const INCOME_CATEGORIES = ['Exam form fee', 'Typing / printing service', 'Certificate copy', 'Other'];

const transactionSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['income', 'expense'], required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    amount: { type: Number, required: true, min: [1, 'Amount must be more than 0'] },
    mode: { type: String, enum: PAY_MODES, required: true },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 200 },
    bill: { type: ObjectId, ref: 'Bill' }, // when this expense pays a monthly bill
    billMonth: { type: String, match: /^\d{4}-\d{2}$/ },

    // Same rules as fees: staff entries wait for approval; nothing is deleted
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'cancelled'], default: 'pending', index: true },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    approvedBy: { type: ObjectId, ref: 'User' },
    approvedAt: Date,
    rejectReason: { type: String, trim: true, maxlength: 200 },
    cancelledBy: { type: ObjectId, ref: 'User' },
    cancelledAt: Date,
    cancelReason: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

transactionSchema.index({ bill: 1, billMonth: 1 });

export default mongoose.model('Transaction', transactionSchema);
