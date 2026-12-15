import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const { ObjectId } = mongoose.Schema.Types;

const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    fatherName: { type: String, trim: true, maxlength: 60 },
    mobile: { type: String, required: true, match: [/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'] },
    address: { type: String, trim: true, maxlength: 200 },
    course: { type: ObjectId, ref: 'Course', required: true },
    batch: { type: ObjectId, ref: 'Batch', required: true },
    session: { type: String, trim: true, maxlength: 30 }, // e.g. "July 2026" for DCA/PGDCA
    admissionDate: { type: Date, default: Date.now },
    totalFee: { type: Number, min: 0, default: 0 }, // full course fee for this student (includes exam & certificate fees)

    // Login details, given when the admission is approved
    studentId: { type: String, unique: true, sparse: true },
    pin: { type: String, select: false },

    // Approval workflow: who added it, who approved it
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    approvedBy: { type: ObjectId, ref: 'User' },
    approvedAt: Date,
    rejectReason: { type: String, trim: true, maxlength: 200 },
    active: { type: Boolean, default: true },
    // Login protection (see utils/loginGuard.js)
    failedLogins: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
  },
  { timestamps: true }
);

studentSchema.pre('save', async function () {
  if (this.isModified('pin') && this.pin) this.pin = await bcrypt.hash(this.pin, 10);
});

studentSchema.methods.comparePin = function (plain) {
  return this.pin ? bcrypt.compare(plain, this.pin) : Promise.resolve(false);
};

export default mongoose.model('Student', studentSchema);
