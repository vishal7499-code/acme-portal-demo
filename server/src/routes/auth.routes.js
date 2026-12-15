import { Router } from 'express';
import User from '../models/User.js';
import Student from '../models/Student.js';
import { signToken, protect } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { checkIp, checkLocked, recordFailure, recordSuccess } from '../utils/loginGuard.js';

const router = Router();

const staffAccount = (u) => ({ kind: 'staff', id: u._id, name: u.name, mobile: u.mobile, role: u.role });
const studentAccount = (s) => ({
  kind: 'student',
  id: s._id,
  name: s.name,
  studentId: s.studentId,
  course: s.course?.name,
  batch: s.batch?.name,
});

// Staff: mobile + password
router.post(
  '/staff/login',
  ah(async (req, res) => {
    checkIp(req.ip);
    const { mobile, password } = req.body;
    const user = await User.findOne({ mobile }).select('+password +failedLogins +lockUntil');
    checkLocked(user);
    if (!user || !user.active || !(await user.comparePassword(password || ''))) {
      await recordFailure(user);
      throw fail(401, 'Wrong mobile number or password');
    }
    await recordSuccess(user);
    res.json({ token: signToken(user._id, 'staff'), account: staffAccount(user) });
  })
);

// Students: Student ID + 4-digit PIN
router.post(
  '/student/login',
  ah(async (req, res) => {
    const studentId = String(req.body.studentId || '').trim().toUpperCase();
    const pin = String(req.body.pin || '');
    checkIp(req.ip);
    const student = await Student.findOne({ studentId, status: 'approved', active: true })
      .select('+pin +failedLogins +lockUntil')
      .populate('course', 'name')
      .populate('batch', 'name');
    checkLocked(student);
    if (!student || !(await student.comparePin(pin))) {
      await recordFailure(student);
      throw fail(401, 'Wrong Student ID or PIN');
    }
    await recordSuccess(student);
    res.json({ token: signToken(student._id, 'student'), account: studentAccount(student) });
  })
);

router.get(
  '/me',
  protect,
  ah(async (req, res) => {
    if (req.staff) return res.json({ account: staffAccount(req.staff) });
    await req.student.populate([{ path: 'course', select: 'name' }, { path: 'batch', select: 'name' }]);
    res.json({ account: studentAccount(req.student) });
  })
);

router.post(
  '/staff/change-password',
  protect,
  ah(async (req, res) => {
    if (!req.staff) throw fail(403, 'Staff only');
    const { current, next } = req.body;
    const user = await User.findById(req.staff._id).select('+password');
    if (!(await user.comparePassword(current || ''))) throw fail(400, 'Current password is wrong');
    if (!next || next.length < 6) throw fail(400, 'New password must be at least 6 characters');
    user.password = next;
    await user.save();
    res.json({ ok: true });
  })
);

export default router;
