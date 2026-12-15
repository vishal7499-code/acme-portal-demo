import mongoose from 'mongoose';

// A monthly bill to remember, e.g. Rent due on the 5th, Internet due on the 10th
const billSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    amount: { type: Number, min: 0, default: 0 }, // usual amount (can change when paying)
    dueDay: { type: Number, required: true, min: 1, max: 31 },
    note: { type: String, trim: true, maxlength: 200 },
    active: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('Bill', billSchema);
