// Fees: collect payments, approvals, cancellations, dues and receipts
import { Router } from 'express';
import Payment, { PAY_MODES } from '../models/Payment.js';
import Student from '../models/Student.js';
import Batch from '../models/Batch.js';
import { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { nextReceiptNo } from '../utils/credentials.js';
import { istDay, istStart, istEnd, istNoon, isDay } from '../utils/time.js';

const router = Router();
router.use(protect);

const isApprover = (req) => Boolean(req.staff) && APPROVERS.includes(req.staff.role);
const sum = (list) => list.reduce((t, p) => t + p.amount, 0);

// Faculty may handle only students in their own batches
async function assertCanHandle(req, student) {
  if (isApprover(req)) return;
  const ids = await Batch.find({ faculty: req.staff._id }).distinct('_id');
  if (!ids.some((id) => id.equals(student.batch?._id || student.batch))) throw fail(403, 'This student is not in your batches');
}

async function approve(payment, approver) {
  payment.status = 'approved';
  payment.receiptNo = await nextReceiptNo(payment.paidOn);
  payment.approvedBy = approver._id;
  payment.approvedAt = new Date();
  await payment.save();
}

// ---------- Staff ----------

// One student's fee account: total, paid, pending, due and history
router.get(
  '/student/:id',
  staff(),
  ah(async (req, res) => {
    const student = await Student.findById(req.params.id).populate('course', 'name fee').populate('batch', 'name');
    if (!student || student.status !== 'approved') throw fail(404, 'Approved student not found');
    await assertCanHandle(req, student);
    const payments = await Payment.find({ student: student._id }).populate('createdBy', 'name').sort({ paidOn: -1, createdAt: -1 });
    const paid = sum(payments.filter((p) => p.status === 'approved'));
    const pending = sum(payments.filter((p) => p.status === 'pending'));
    const totalFee = student.totalFee || 0;
    res.json({ student, totalFee, paid, pending, due: Math.max(0, totalFee - paid), payments });
  })
);

// Record a payment. Owner/admin entries are approved at once and get a receipt number.
router.post(
  '/',
  staff(),
  ah(async (req, res) => {
    const { student: studentId, amount, mode, paidOn, note } = req.body;
    const amt = Math.round(Number(amount));
    if (!(amt > 0)) throw fail(400, 'Enter the amount');
    if (!PAY_MODES.includes(mode)) throw fail(400, 'Choose Cash, Online (P) or Online (V)');
    const day = isDay(paidOn) ? paidOn : istDay();
    if (day > istDay()) throw fail(400, 'Payment date cannot be in the future');

    const student = await Student.findById(studentId);
    if (!student || student.status !== 'approved') throw fail(404, 'Approved student not found');
    await assertCanHandle(req, student);
    if (!student.totalFee) throw fail(400, 'Total fee is not set for this student. Owner/admin must set it first.');

    const open = await Payment.find({ student: student._id, status: { $in: ['approved', 'pending'] } });
    const balance = student.totalFee - sum(open);
    if (amt > balance) throw fail(400, `Amount is more than the balance due (₹${Math.max(0, balance)}).`);

    const payment = new Payment({ student: student._id, amount: amt, mode, paidOn: istNoon(day), note, createdBy: req.staff._id });
    if (isApprover(req)) await approve(payment, req.staff);
    else await payment.save();
    res.status(201).json({
      payment,
      message: payment.status === 'approved' ? `Saved. Receipt ${payment.receiptNo}` : 'Saved. Waiting for owner/admin approval.',
    });
  })
);

// Payments list with totals. Faculty see only the entries they made.
// GET /api/fees?from=2026-12-01&to=2026-12-31&mode=cash&status=approved
router.get(
  '/',
  staff(),
  ah(async (req, res) => {
    const filter = {};
    if (!isApprover(req)) filter.createdBy = req.staff._id;
    if (['pending', 'approved', 'rejected', 'cancelled'].includes(req.query.status)) filter.status = req.query.status;
    if (PAY_MODES.includes(req.query.mode)) filter.mode = req.query.mode;
    if (isDay(req.query.from) || isDay(req.query.to)) {
      filter.paidOn = {};
      if (isDay(req.query.from)) filter.paidOn.$gte = istStart(req.query.from);
      if (isDay(req.query.to)) filter.paidOn.$lte = istEnd(req.query.to);
    }
    const payments = await Payment.find(filter)
      .populate({ path: 'student', select: 'name studentId mobile course', populate: { path: 'course', select: 'name' } })
      .populate('createdBy', 'name')
      .sort({ paidOn: -1, createdAt: -1 })
      .limit(1000);

    const totals = { cash: 0, 'online-p': 0, 'online-v': 0, total: 0 };
    for (const p of payments) {
      if (p.status !== 'approved') continue;
      totals[p.mode] += p.amount;
      totals.total += p.amount;
    }
    res.json({ payments, totals });
  })
);

// Students with balance due (owner/admin)
router.get(
  '/dues',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const students = await Student.find({ status: 'approved', active: true, totalFee: { $gt: 0 } })
      .select('name studentId mobile course batch totalFee')
      .populate('course', 'name')
      .populate('batch', 'name')
      .lean();
    const paid = await Payment.aggregate([
      { $match: { status: 'approved', student: { $in: students.map((s) => s._id) } } },
      { $group: { _id: '$student', paid: { $sum: '$amount' }, lastPaid: { $max: '$paidOn' } } },
    ]);
    const map = Object.fromEntries(paid.map((p) => [String(p._id), p]));
    const dues = students
      .map((s) => {
        const p = map[String(s._id)];
        const paidAmt = p?.paid || 0;
        return { ...s, paid: paidAmt, due: s.totalFee - paidAmt, lastPaid: p?.lastPaid || null };
      })
      .filter((s) => s.due > 0)
      .sort((a, b) => b.due - a.due);
    res.json({ dues, totalDue: dues.reduce((t, s) => t + s.due, 0) });
  })
);

router.post(
  '/:id/approve',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const payment = await Payment.findById(req.params.id);
    if (!payment) throw fail(404, 'Payment not found');
    if (payment.status !== 'pending') throw fail(400, 'Only pending entries can be approved');
    await approve(payment, req.staff);
    res.json({ payment });
  })
);

router.post(
  '/:id/reject',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const payment = await Payment.findById(req.params.id);
    if (!payment) throw fail(404, 'Payment not found');
    if (payment.status !== 'pending') throw fail(400, 'Only pending entries can be rejected');
    payment.status = 'rejected';
    payment.rejectReason = req.body.reason;
    payment.approvedBy = req.staff._id;
    payment.approvedAt = new Date();
    await payment.save();
    res.json({ ok: true });
  })
);

// Approved payments are never deleted, only cancelled with a reason
router.post(
  '/:id/cancel',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const reason = String(req.body.reason || '').trim();
    if (reason.length < 3) throw fail(400, 'Please write the reason for cancelling');
    const payment = await Payment.findById(req.params.id);
    if (!payment) throw fail(404, 'Payment not found');
    if (payment.status !== 'approved') throw fail(400, 'Only approved payments can be cancelled');
    payment.status = 'cancelled';
    payment.cancelReason = reason;
    payment.cancelledBy = req.staff._id;
    payment.cancelledAt = new Date();
    await payment.save();
    res.json({ ok: true });
  })
);

// ---------- Receipt (staff, or the student who paid) ----------
router.get(
  '/:id',
  ah(async (req, res) => {
    const payment = await Payment.findById(req.params.id)
      .populate({ path: 'student', select: 'name fatherName studentId mobile totalFee course batch', populate: [{ path: 'course', select: 'name' }, { path: 'batch', select: 'name' }] })
      .populate('createdBy', 'name')
      .populate('approvedBy', 'name')
      .populate('cancelledBy', 'name');
    if (!payment) throw fail(404, 'Receipt not found');
    if (req.student && (!payment.student._id.equals(req.student._id) || !['approved', 'cancelled'].includes(payment.status))) {
      throw fail(404, 'Receipt not found');
    }

    // Total paid up to and including this payment (for the balance shown on the receipt)
    const earlier = await Payment.find({
      student: payment.student._id,
      status: 'approved',
      $or: [{ paidOn: { $lt: payment.paidOn } }, { paidOn: payment.paidOn, createdAt: { $lte: payment.createdAt } }],
    }).select('amount');
    const paidTillNow = sum(earlier);
    const totalFee = payment.student.totalFee || 0;
    res.json({ payment, totalFee, paidTillNow, balance: Math.max(0, totalFee - paidTillNow) });
  })
);

export default router;
