// Daily attendance per batch
import { Router } from 'express';
import Attendance, { ATT_STATUS } from '../models/Attendance.js';
import Student from '../models/Student.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { isApprover, assertBatch } from '../utils/scope.js';
import { istDay, isDay } from '../utils/time.js';

const router = Router();
router.use(protect, staff());

const isSunday = (day) => new Date(`${day}T12:00:00+05:30`).getUTCDay() === 0;
const yesterday = () => istDay(new Date(Date.now() - 86_400_000));

// Faculty can mark or change today and yesterday; owner/admin any day
const canEdit = (req, day) => isApprover(req) || (day >= yesterday() && day <= istDay());

const batchStudents = (batch) =>
  Student.find({ batch, status: 'approved', active: true }).select('name studentId course').populate('course', 'name').sort({ name: 1 });

// GET /api/attendance?batch=<id>&date=2026-12-10
router.get(
  '/',
  ah(async (req, res) => {
    const day = isDay(req.query.date) ? req.query.date : istDay();
    const batch = await assertBatch(req, req.query.batch);
    const [students, record] = await Promise.all([
      batchStudents(batch._id),
      Attendance.findOne({ batch: batch._id, date: day }).populate('markedBy', 'name').populate('updatedBy', 'name'),
    ]);
    res.json({ date: day, sunday: isSunday(day), editable: canEdit(req, day) && !isSunday(day), students, record });
  })
);

// PUT /api/attendance { batch, date, entries: [{ student, status }] }
router.put(
  '/',
  ah(async (req, res) => {
    const { batch: batchId, date, entries = [] } = req.body;
    if (!isDay(date)) throw fail(400, 'Choose a date');
    if (date > istDay()) throw fail(400, 'Cannot mark attendance for a future date');
    if (isSunday(date)) throw fail(400, 'Sunday is a holiday');
    if (!canEdit(req, date)) throw fail(403, 'Only owner/admin can change attendance older than yesterday');
    const batch = await assertBatch(req, batchId);

    const allowed = new Set((await batchStudents(batch._id)).map((s) => String(s._id)));
    const clean = entries
      .filter((e) => allowed.has(String(e.student)) && ATT_STATUS.includes(e.status))
      .map((e) => ({ student: e.student, status: e.status }));
    if (!clean.length) throw fail(400, 'No students to save');

    const record = await Attendance.findOneAndUpdate(
      { batch: batch._id, date },
      { $set: { entries: clean, updatedBy: req.staff._id }, $setOnInsert: { markedBy: req.staff._id } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    res.json({ record });
  })
);

// Monthly report: GET /api/attendance/report?batch=<id>&month=2026-12
router.get(
  '/report',
  ah(async (req, res) => {
    const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : istDay().slice(0, 7);
    const batch = await assertBatch(req, req.query.batch);
    const [students, records] = await Promise.all([
      batchStudents(batch._id),
      Attendance.find({ batch: batch._id, date: { $gte: `${month}-01`, $lte: `${month}-31` } }).sort({ date: 1 }).lean(),
    ]);
    const counts = {};
    for (const r of records) {
      for (const e of r.entries) {
        const c = (counts[String(e.student)] ||= { P: 0, A: 0, L: 0 });
        c[e.status] += 1;
      }
    }
    res.json({
      month,
      days: records.map((r) => r.date),
      students: students.map((s) => {
        const c = counts[String(s._id)] || { P: 0, A: 0, L: 0 };
        const marked = c.P + c.A + c.L;
        return { _id: s._id, name: s.name, studentId: s.studentId, ...c, percent: marked ? Math.round((100 * c.P) / marked) : null };
      }),
    });
  })
);

export default router;
