import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// Cash, Online (P), Online (V): same heads as the income register
export const PAY_MODES = ['cash', 'online-p', 'online-v'];

// A fee payment. Never deleted: wrong entries are rejected (pending) or cancelled (approved).
const paymentSchema = new mongoose.Schema(
  {
    student: { type: ObjectId, ref: 'Student', required: true, index: true },
    amount: { type: Number, required: true, min: [1, 'Amount must be more than 0'] },
    mode: { type: String, enum: PAY_MODES, required: true },
    paidOn: { type: Date, required: true, index: true },
    note: { type: String, trim: true, maxlength: 200 },

    status: { type: String, enum: ['pending', 'approved', 'rejected', 'cancelled'], default: 'pending', index: true },
    receiptNo: { type: String, unique: true, sparse: true }, // given on approval, e.g. ACME/26-27/0001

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

export default mongoose.model('Payment', paymentSchema);
