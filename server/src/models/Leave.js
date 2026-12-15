import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

export const LEAVE_TYPES = ['casual', 'sick', 'other'];

const leaveSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true, index: true },
    from: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    to: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    days: { type: Number, required: true, min: 1 }, // working days (Mon–Sat)
    type: { type: String, enum: LEAVE_TYPES, default: 'casual' },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'cancelled'], default: 'pending', index: true },
    decidedBy: { type: ObjectId, ref: 'User' },
    decidedAt: Date,
    decisionNote: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

export default mongoose.model('Leave', leaveSchema);
