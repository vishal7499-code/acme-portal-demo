import mongoose from 'mongoose';

// A batch is a class group at a time slot. It can hold students of
// different courses (one teacher often teaches 2-3 courses together).
const batchSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    timing: { type: String, trim: true, maxlength: 40 }, // e.g. "9:00 - 10:00 AM"
    lab: { type: String, trim: true, maxlength: 30 },
    faculty: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Batch', batchSchema);
