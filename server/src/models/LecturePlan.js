import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// One planned topic for one class. No approval needed (teachers may skip or move topics).
const lecturePlanSchema = new mongoose.Schema(
  {
    faculty: { type: ObjectId, ref: 'User', required: true, index: true },
    batch: { type: ObjectId, ref: 'Batch', required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    topic: { type: String, required: true, trim: true, maxlength: 150 },
    notes: { type: String, trim: true, maxlength: 300 },
    status: { type: String, enum: ['planned', 'done', 'skipped'], default: 'planned' },
  },
  { timestamps: true }
);

lecturePlanSchema.index({ date: 1 });

export default mongoose.model('LecturePlan', lecturePlanSchema);
