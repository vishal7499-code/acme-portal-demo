import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// Staff accounts only. Students are in the Student model.
export const STAFF_ROLES = ['owner', 'admin', 'faculty'];
export const APPROVERS = ['owner', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    mobile: { type: String, required: true, unique: true, match: [/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'] },
    password: { type: String, required: true, minlength: [6, 'Password must be at least 6 characters'], select: false },
    role: { type: String, enum: STAFF_ROLES, default: 'faculty' },
    active: { type: Boolean, default: true },
    // Login protection (see utils/loginGuard.js)
    failedLogins: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

export default mongoose.model('User', userSchema);
