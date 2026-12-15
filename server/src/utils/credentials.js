import crypto from 'crypto';
import Counter from '../models/Counter.js';
import { financialYear } from './time.js';

// Student IDs look like ACME2026-0001, counting up each year
export async function nextStudentId() {
  const year = new Date().getFullYear();
  const c = await Counter.findOneAndUpdate({ _id: `student-${year}` }, { $inc: { seq: 1 } }, { returnDocument: 'after', upsert: true });
  return `ACME${year}-${String(c.seq).padStart(4, '0')}`;
}

// Receipt numbers restart every financial year: ACME/26-27/0001
export async function nextReceiptNo(date = new Date()) {
  const fy = financialYear(date);
  const c = await Counter.findOneAndUpdate({ _id: `receipt-${fy}` }, { $inc: { seq: 1 } }, { returnDocument: 'after', upsert: true });
  return `ACME/${fy}/${String(c.seq).padStart(4, '0')}`;
}

// Random 4-digit PIN
export const newPin = () => String(crypto.randomInt(0, 10000)).padStart(4, '0');

// Approves a student and gives them login details.
// The plain PIN is returned only here: share it with the student once.
export async function issueCredentials(student, approver) {
  const pin = newPin();
  if (!student.studentId) student.studentId = await nextStudentId();
  student.pin = pin;
  student.status = 'approved';
  student.approvedBy = approver._id;
  student.approvedAt = new Date();
  await student.save();
  return { studentId: student.studentId, pin, name: student.name, mobile: student.mobile };
}
