import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    duration: { type: String, trim: true, default: '' }, // e.g. "3 months"
    fee: { type: Number, min: 0, default: 0 }, // 0 = show "Ask for fees" on the website
    description: { type: String, trim: true, default: '' },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Course', courseSchema);
