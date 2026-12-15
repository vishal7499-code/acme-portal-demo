// Staff attendance: self check-in / check-out; owner/admin daily register and monthly report
import { Router } from 'express';
import StaffAttendance, { STAFF_STATUS } from '../models/StaffAttendance.js';
import User, { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { istDay, isDay, isMonth, isSunday, monthRange, workingDays } from '../utils/time.js';

const router = Router();
router.use(protect, staff());

// My own attendance for a month (?month=2026-12)
router.get(
  '/me',
  ah(async (req, res) => {
    const month = isMonth(req.query.month) ? req.query.month : istDay().slice(0, 7);
    const { from, to } = monthRange(month);
    const records = await StaffAttendance.find({ user: req.staff._id, date: { $gte: from, $lte: to } }).sort({ date: -1 });
    const today = await StaffAttendance.findOne({ user: req.staff._id, date: istDay() });
    res.json({ month, records, today, sunday: isSunday(istDay()) });
  })
);

router.post(
  '/check-in',
  ah(async (req, res) => {
    const day = istDay();
    if (isSunday(day)) throw fail(400, 'Sunday is a holiday');
    const existing = await StaffAttendance.findOne({ user: req.staff._id, date: day });
    if (existing?.status === 'L') throw fail(400, 'You are on approved leave today');
    if (existing?.inTime) throw fail(400, 'You have already checked in today');
    const record = await StaffAttendance.findOneAndUpdate(
      { user: req.staff._id, date: day },
      { $set: { status: 'P', inTime: new Date(), markedBy: req.staff._id } },
      { upsert: true, returnDocument: 'after' }
    );
    res.json({ record });
  })
);

router.post(
  '/check-out',
  ah(async (req, res) => {
    const record = await StaffAttendance.findOne({ user: req.staff._id, date: istDay() });
    if (!record?.inTime) throw fail(400, 'Please check in first');
    record.outTime = new Date();
    await record.save();
    res.json({ record });
  })
);

// ---------- Owner / admin ----------

// Daily register: GET /api/staff-attendance/day?date=2026-12-10
router.get(
  '/day',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const day = isDay(req.query.date) ? req.query.date : istDay();
    const [users, records] = await Promise.all([
      User.find({ active: true }).select('name role').sort({ name: 1 }),
      StaffAttendance.find({ date: day }).populate('markedBy', 'name'),
    ]);
    const map = Object.fromEntries(records.map((r) => [String(r.user), r]));
    res.json({ date: day, sunday: isSunday(day), staff: users.map((u) => ({ user: u, record: map[String(u._id)] || null })) });
  })
);

// Mark / correct: PUT /api/staff-attendance/day { date, entries: [{ user, status, note }] }
router.put(
  '/day',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const { date, entries = [] } = req.body;
    if (!isDay(date)) throw fail(400, 'Choose a date');
    if (date > istDay()) throw fail(400, 'Cannot mark a future date');
    if (isSunday(date)) throw fail(400, 'Sunday is a holiday');
    let saved = 0;
    for (const e of entries) {
      if (!STAFF_STATUS.includes(e.status)) continue;
      await StaffAttendance.findOneAndUpdate(
        { user: e.user, date },
        { $set: { status: e.status, note: e.note, markedBy: req.staff._id } },
        { upsert: true, runValidators: true }
      );
      saved += 1;
    }
    res.json({ saved });
  })
);

// Monthly report: GET /api/staff-attendance/report?month=2026-12
router.get(
  '/report',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const month = isMonth(req.query.month) ? req.query.month : istDay().slice(0, 7);
    const { from, to } = monthRange(month);
    const until = to < istDay() ? to : istDay(); // count working days only up to today
    const working = from <= until ? workingDays(from, until).length : 0;
    const [users, records] = await Promise.all([
      User.find({ active: true }).select('name role').sort({ name: 1 }),
      StaffAttendance.find({ date: { $gte: from, $lte: to } }).lean(),
    ]);
    const counts = {};
    for (const r of records) {
      const c = (counts[String(r.user)] ||= { P: 0, H: 0, A: 0, L: 0 });
      c[r.status] += 1;
    }
    res.json({
      month,
      workingDays: working,
      staff: users.map((u) => {
        const c = counts[String(u._id)] || { P: 0, H: 0, A: 0, L: 0 };
        return { user: u, ...c, notMarked: Math.max(0, working - (c.P + c.H + c.A + c.L)) };
      }),
    });
  })
);

export default router;
