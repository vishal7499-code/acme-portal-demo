import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// P = present, H = half day, A = absent, L = leave
export const STAFF_STATUS = ['P', 'H', 'A', 'L'];

const staffAttendanceSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    status: { type: String, enum: STAFF_STATUS, required: true },
    inTime: Date,
    outTime: Date,
    note: { type: String, trim: true, maxlength: 200 },
    markedBy: { type: ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

staffAttendanceSchema.index({ user: 1, date: 1 }, { unique: true });
staffAttendanceSchema.index({ date: 1 });

export default mongoose.model('StaffAttendance', staffAttendanceSchema);
