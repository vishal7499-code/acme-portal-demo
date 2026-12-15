import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

export const ATT_STATUS = ['P', 'A', 'L']; // Present, Absent, Leave

// One record per batch per day
const attendanceSchema = new mongoose.Schema(
  {
    batch: { type: ObjectId, ref: 'Batch', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // India date, YYYY-MM-DD
    entries: [
      {
        _id: false,
        student: { type: ObjectId, ref: 'Student', required: true },
        status: { type: String, enum: ATT_STATUS, required: true },
      },
    ],
    markedBy: { type: ObjectId, ref: 'User', required: true },
    updatedBy: { type: ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

attendanceSchema.index({ batch: 1, date: 1 }, { unique: true });
attendanceSchema.index({ 'entries.student': 1, date: 1 });

export default mongoose.model('Attendance', attendanceSchema);
