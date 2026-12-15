// Monthly report for owner/admin
import { Router } from 'express';
import Student from '../models/Student.js';
import Payment, { PAY_MODES } from '../models/Payment.js';
import Transaction from '../models/Transaction.js';
import Enquiry from '../models/Enquiry.js';
import Attendance from '../models/Attendance.js';
import StaffAttendance from '../models/StaffAttendance.js';
import Test from '../models/Test.js';
import User, { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah } from '../utils/http.js';
import { istDay, isMonth, monthRange, istStart, istEnd, workingDays } from '../utils/time.js';

const router = Router();
router.use(protect, staff(...APPROVERS));

const byMode = () => Object.fromEntries([...PAY_MODES, 'total'].map((m) => [m, 0]));

router.get(
  '/monthly',
  ah(async (req, res) => {
    const month = isMonth(req.query.month) ? req.query.month : istDay().slice(0, 7);
    const { from, to } = monthRange(month);
    const start = istStart(from);
    const end = istEnd(to);

    const [admitted, payments, entries, enquiries, joined, attendance, staffRecs, users, tests, activeStudents, allPaid] = await Promise.all([
      Student.find({ status: 'approved', approvedAt: { $gte: start, $lte: end } }).populate('course', 'name').select('course').lean(),
      Payment.find({ status: 'approved', paidOn: { $gte: start, $lte: end } }).select('amount mode').lean(),
      Transaction.find({ status: 'approved', date: { $gte: from, $lte: to } }).select('kind amount mode category').lean(),
      Enquiry.countDocuments({ createdAt: { $gte: start, $lte: end } }),
      Enquiry.countDocuments({ createdAt: { $gte: start, $lte: end }, status: 'joined' }),
      Attendance.find({ date: { $gte: from, $lte: to } }).select('entries').lean(),
      StaffAttendance.find({ date: { $gte: from, $lte: to } }).select('user status').lean(),
      User.find({ active: true }).select('name').sort({ name: 1 }).lean(),
      Test.countDocuments({ date: { $gte: from, $lte: to } }),
      Student.find({ status: 'approved', active: true, totalFee: { $gt: 0 } }).select('totalFee').lean(),
      Payment.aggregate([{ $match: { status: 'approved' } }, { $group: { _id: '$student', paid: { $sum: '$amount' } } }]),
    ]);

    // Admissions by course
    const byCourse = {};
    for (const s of admitted) byCourse[s.course?.name || 'Unknown'] = (byCourse[s.course?.name || 'Unknown'] || 0) + 1;

    // Money
    const fees = byMode();
    for (const p of payments) {
      fees[p.mode] += p.amount;
      fees.total += p.amount;
    }
    const otherIncome = byMode();
    const expenses = byMode();
    const expenseByCategory = {};
    const incomeByCategory = {};
    for (const t of entries) {
      const bucket = t.kind === 'income' ? otherIncome : expenses;
      bucket[t.mode] += t.amount;
      bucket.total += t.amount;
      const cat = t.kind === 'income' ? incomeByCategory : expenseByCategory;
      cat[t.category] = (cat[t.category] || 0) + t.amount;
    }
    const net = Object.fromEntries([...PAY_MODES, 'total'].map((m) => [m, fees[m] + otherIncome[m] - expenses[m]]));

    // Fee balance still due today (all active students)
    const paidMap = Object.fromEntries(allPaid.map((p) => [String(p._id), p.paid]));
    const totalDue = activeStudents.reduce((t, s) => t + Math.max(0, s.totalFee - (paidMap[String(s._id)] || 0)), 0);

    // Student attendance %
    let present = 0;
    let marked = 0;
    for (const r of attendance) {
      for (const e of r.entries) {
        marked += 1;
        if (e.status === 'P') present += 1;
      }
    }

    // Staff attendance
    const until = to < istDay() ? to : istDay();
    const working = from <= until ? workingDays(from, until).length : 0;
    const staffCounts = {};
    for (const r of staffRecs) {
      const c = (staffCounts[String(r.user)] ||= { P: 0, H: 0, A: 0, L: 0 });
      c[r.status] += 1;
    }

    res.json({
      month,
      admissions: { total: admitted.length, byCourse },
      money: { fees, otherIncome, expenses, net, expenseByCategory, incomeByCategory },
      totalDue,
      enquiries: { total: enquiries, joined },
      studentAttendance: { percent: marked ? Math.round((100 * present) / marked) : null, classDays: attendance.length },
      tests,
      staff: { workingDays: working, list: users.map((u) => ({ name: u.name, ...(staffCounts[String(u._id)] || { P: 0, H: 0, A: 0, L: 0 }) })) },
    });
  })
);

export default router;
