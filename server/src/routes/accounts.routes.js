// Income & expense register (besides fees) and the combined daybook
import { Router } from 'express';
import Transaction, { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../models/Transaction.js';
import Payment, { PAY_MODES } from '../models/Payment.js';
import { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { isApprover } from '../utils/scope.js';
import { istDay, isDay, istStart, istEnd } from '../utils/time.js';

const router = Router();
router.use(protect, staff());

export async function createTransaction(req, data) {
  const { kind, date, amount, mode, category, description, bill, billMonth } = data;
  if (!['income', 'expense'].includes(kind)) throw fail(400, 'Choose income or expense');
  const day = isDay(date) ? date : istDay();
  if (day > istDay()) throw fail(400, 'Date cannot be in the future');
  const amt = Math.round(Number(amount));
  if (!(amt > 0)) throw fail(400, 'Enter the amount');
  if (!PAY_MODES.includes(mode)) throw fail(400, 'Choose Cash, Online (P) or Online (V)');
  if (!category || !String(category).trim()) throw fail(400, 'Choose a category');
  const t = new Transaction({ kind, date: day, amount: amt, mode, category, description, bill, billMonth, createdBy: req.staff._id });
  if (isApprover(req)) {
    t.status = 'approved';
    t.approvedBy = req.staff._id;
    t.approvedAt = new Date();
  }
  await t.save();
  return t;
}

router.get('/categories', (req, res) => res.json({ expense: EXPENSE_CATEGORIES, income: INCOME_CATEGORIES }));

router.post(
  '/transactions',
  ah(async (req, res) => {
    const t = await createTransaction(req, { ...req.body, bill: undefined, billMonth: undefined });
    res.status(201).json({ transaction: t, message: t.status === 'approved' ? 'Saved.' : 'Saved. Waiting for owner/admin approval.' });
  })
);

// GET /api/accounts/transactions?from&to&kind&status  (faculty: only their own entries)
router.get(
  '/transactions',
  ah(async (req, res) => {
    const filter = {};
    if (!isApprover(req)) filter.createdBy = req.staff._id;
    if (['income', 'expense'].includes(req.query.kind)) filter.kind = req.query.kind;
    if (['pending', 'approved', 'rejected', 'cancelled'].includes(req.query.status)) filter.status = req.query.status;
    if (isDay(req.query.from) || isDay(req.query.to)) {
      filter.date = {};
      if (isDay(req.query.from)) filter.date.$gte = req.query.from;
      if (isDay(req.query.to)) filter.date.$lte = req.query.to;
    }
    const transactions = await Transaction.find(filter).populate('createdBy', 'name').sort({ date: -1, createdAt: -1 }).limit(500);
    res.json({ transactions });
  })
);

async function pendingEntry(id) {
  const t = await Transaction.findById(id);
  if (!t) throw fail(404, 'Entry not found');
  return t;
}

router.post(
  '/transactions/:id/approve',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const t = await pendingEntry(req.params.id);
    if (t.status !== 'pending') throw fail(400, 'Only pending entries can be approved');
    Object.assign(t, { status: 'approved', approvedBy: req.staff._id, approvedAt: new Date() });
    await t.save();
    res.json({ ok: true });
  })
);

router.post(
  '/transactions/:id/reject',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const t = await pendingEntry(req.params.id);
    if (t.status !== 'pending') throw fail(400, 'Only pending entries can be rejected');
    Object.assign(t, { status: 'rejected', rejectReason: req.body.reason, approvedBy: req.staff._id, approvedAt: new Date() });
    await t.save();
    res.json({ ok: true });
  })
);

router.post(
  '/transactions/:id/cancel',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const reason = String(req.body.reason || '').trim();
    if (reason.length < 3) throw fail(400, 'Please write the reason for cancelling');
    const t = await pendingEntry(req.params.id);
    if (t.status !== 'approved') throw fail(400, 'Only approved entries can be cancelled');
    Object.assign(t, { status: 'cancelled', cancelReason: reason, cancelledBy: req.staff._id, cancelledAt: new Date() });
    await t.save();
    res.json({ ok: true });
  })
);

// Daybook: fees + other income + expenses for a period, with totals per mode
// GET /api/accounts/daybook?from=2026-12-01&to=2026-12-10
router.get(
  '/daybook',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const to = isDay(req.query.to) ? req.query.to : istDay();
    const from = isDay(req.query.from) ? req.query.from : to;
    const [fees, entries] = await Promise.all([
      Payment.find({ status: 'approved', paidOn: { $gte: istStart(from), $lte: istEnd(to) } })
        .populate('student', 'name studentId')
        .lean(),
      Transaction.find({ status: 'approved', date: { $gte: from, $lte: to } }).populate('createdBy', 'name').lean(),
    ]);

    const rows = [
      ...fees.map((p) => ({
        _id: p._id,
        source: 'fee',
        kind: 'income',
        date: istDay(p.paidOn),
        amount: p.amount,
        mode: p.mode,
        category: 'Fees',
        description: `${p.student?.name || ''} (${p.student?.studentId || ''}) · ${p.receiptNo}`,
      })),
      ...entries.map((t) => ({
        _id: t._id,
        source: 'entry',
        kind: t.kind,
        date: t.date,
        amount: t.amount,
        mode: t.mode,
        category: t.category,
        description: t.description || '',
        by: t.createdBy?.name,
      })),
    ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

    const blank = () => Object.fromEntries([...PAY_MODES, 'total'].map((m) => [m, 0]));
    const totals = { income: blank(), expense: blank(), net: blank() };
    const byCategory = {};
    for (const r of rows) {
      totals[r.kind][r.mode] += r.amount;
      totals[r.kind].total += r.amount;
      if (r.kind === 'expense') byCategory[r.category] = (byCategory[r.category] || 0) + r.amount;
    }
    for (const m of [...PAY_MODES, 'total']) totals.net[m] = totals.income[m] - totals.expense[m];
    res.json({ from, to, rows, totals, expenseByCategory: byCategory });
  })
);

export default router;
