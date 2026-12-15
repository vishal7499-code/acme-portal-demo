// Staff: admissions, approvals and student list
import { Router } from 'express';
import Student from '../models/Student.js';
import Batch from '../models/Batch.js';
import Course from '../models/Course.js';
import { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail, MOBILE, escapeRegex } from '../utils/http.js';
import { issueCredentials, newPin } from '../utils/credentials.js';

const router = Router();
router.use(protect, staff());

const isApprover = (req) => APPROVERS.includes(req.staff.role);

// Faculty see only students in their own batches
async function myBatchIds(req) {
  return Batch.find({ faculty: req.staff._id }).distinct('_id');
}

async function canSee(req, student) {
  if (isApprover(req)) return true;
  const ids = await myBatchIds(req);
  return ids.some((id) => id.equals(student.batch?._id || student.batch));
}

const populateAll = (q) =>
  q
    .populate('course', 'name')
    .populate('batch', 'name timing')
    .populate('createdBy', 'name')
    .populate('approvedBy', 'name');

// GET /api/students?status=pending&batch=<id>&q=rahul
router.get(
  '/',
  ah(async (req, res) => {
    const filter = {};
    if (!isApprover(req)) {
      const ids = await myBatchIds(req);
      if (req.query.batch && !ids.some((id) => id.equals(req.query.batch))) throw fail(403, 'Not your batch');
      filter.batch = req.query.batch || { $in: ids };
    } else if (req.query.batch) {
      filter.batch = req.query.batch;
    }
    if (['pending', 'approved', 'rejected'].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.q) {
      const r = new RegExp(escapeRegex(req.query.q), 'i');
      filter.$or = [{ name: r }, { mobile: r }, { studentId: r }];
    }
    const students = await populateAll(Student.find(filter)).sort({ createdAt: -1 }).limit(500);
    res.json({ students });
  })
);

// New admission. Faculty entries wait for approval; owner/admin entries are approved straight away.
router.post(
  '/',
  ah(async (req, res) => {
    const { name, fatherName, mobile, address, course, batch, session, totalFee } = req.body;
    if (!name || name.trim().length < 2) throw fail(400, 'Please enter the student name');
    if (!MOBILE.test(mobile || '')) throw fail(400, 'Enter a valid 10-digit mobile number');
    const c = await Course.findById(course);
    if (!c) throw fail(400, 'Please choose a course');
    const fee = totalFee === undefined || totalFee === '' ? c.fee : Number(totalFee);
    if (!(fee >= 0)) throw fail(400, 'Enter a valid total fee');
    const b = await Batch.findById(batch);
    if (!b) throw fail(400, 'Please choose a batch');
    if (!isApprover(req) && !b.faculty.some((f) => f.equals(req.staff._id))) {
      throw fail(403, 'You can only add students to your own batches');
    }
    const duplicate = await Student.exists({ mobile, course, status: { $ne: 'rejected' } });
    if (duplicate) throw fail(409, 'A student with this mobile number is already admitted in this course');

    const student = new Student({ name: name.trim(), fatherName, mobile, address, course, batch, session, totalFee: fee, createdBy: req.staff._id });
    if (isApprover(req)) {
      const credentials = await issueCredentials(student, req.staff);
      return res.status(201).json({ student, credentials });
    }
    await student.save();
    res.status(201).json({ student, message: 'Saved. Waiting for owner/admin approval.' });
  })
);

// Edit details. Faculty can edit only their own entries that are still pending.
router.patch(
  '/:id',
  ah(async (req, res) => {
    const student = await Student.findById(req.params.id);
    if (!student) throw fail(404, 'Student not found');
    if (!isApprover(req)) {
      const own = student.createdBy.equals(req.staff._id) && student.status === 'pending';
      if (!own) throw fail(403, 'Only owner/admin can edit this record');
    }
    for (const key of ['name', 'fatherName', 'mobile', 'address', 'course', 'batch', 'session', 'totalFee']) {
      if (req.body[key] !== undefined) student[key] = req.body[key];
    }
    await student.save();
    res.json({ student: await populateAll(Student.findById(student._id)) });
  })
);

router.post(
  '/:id/approve',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const student = await Student.findById(req.params.id);
    if (!student) throw fail(404, 'Student not found');
    if (student.status !== 'pending') throw fail(400, 'Only pending entries can be approved');
    res.json({ credentials: await issueCredentials(student, req.staff) });
  })
);

router.post(
  '/:id/reject',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const student = await Student.findById(req.params.id);
    if (!student) throw fail(404, 'Student not found');
    if (student.status !== 'pending') throw fail(400, 'Only pending entries can be rejected');
    student.status = 'rejected';
    student.rejectReason = req.body.reason;
    student.approvedBy = req.staff._id;
    student.approvedAt = new Date();
    await student.save();
    res.json({ ok: true });
  })
);

// New PIN when a student forgets it
router.post(
  '/:id/reset-pin',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const student = await Student.findById(req.params.id);
    if (!student || student.status !== 'approved') throw fail(404, 'Approved student not found');
    const pin = newPin();
    student.pin = pin;
    await student.save();
    res.json({ credentials: { studentId: student.studentId, pin, name: student.name, mobile: student.mobile } });
  })
);

// Block / unblock a student's login
router.patch(
  '/:id/active',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const student = await Student.findByIdAndUpdate(req.params.id, { active: Boolean(req.body.active) }, { returnDocument: 'after' });
    if (!student) throw fail(404, 'Student not found');
    res.json({ ok: true, active: student.active });
  })
);

router.get(
  '/:id',
  ah(async (req, res) => {
    const student = await populateAll(Student.findById(req.params.id));
    if (!student || !(await canSee(req, student))) throw fail(404, 'Student not found');
    res.json({ student });
  })
);

export default router;
