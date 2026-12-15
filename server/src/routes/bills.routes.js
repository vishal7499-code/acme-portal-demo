// Monthly bills with due-day reminders. Paying a bill records an expense.
import { Router } from 'express';
import Bill from '../models/Bill.js';
import Transaction from '../models/Transaction.js';
import { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { istDay, isMonth, monthRange } from '../utils/time.js';
import { createTransaction } from './accounts.routes.js';

const router = Router();
router.use(protect, staff(...APPROVERS));

export const DUE_SOON_DAYS = 5;

const dayDiff = (a, b) => Math.round((new Date(`${a}T00:00:00Z`) - new Date(`${b}T00:00:00Z`)) / 86_400_000);

// Status of every active bill for a month: paid / overdue / due-soon / upcoming
export async function billStatus(month = istDay().slice(0, 7)) {
  const { last } = monthRange(month);
  const today = istDay();
  const bills = await Bill.find({ active: true }).sort({ dueDay: 1 }).lean();
  const paid = await Transaction.find({ bill: { $in: bills.map((b) => b._id) }, billMonth: month, status: { $in: ['approved', 'pending'] } })
    .select('bill amount date status')
    .lean();
  const paidMap = Object.fromEntries(paid.map((p) => [String(p.bill), p]));
  return bills.map((b) => {
    const dueDate = `${month}-${String(Math.min(b.dueDay, last)).padStart(2, '0')}`;
    const payment = paidMap[String(b._id)] || null;
    const daysLeft = dayDiff(dueDate, today);
    const state = payment ? 'paid' : daysLeft < 0 ? 'overdue' : daysLeft <= DUE_SOON_DAYS ? 'due-soon' : 'upcoming';
    return { ...b, month, dueDate, daysLeft, state, payment };
  });
}

router.get(
  '/',
  ah(async (req, res) => {
    const month = isMonth(req.query.month) ? req.query.month : istDay().slice(0, 7);
    const [status, inactive] = await Promise.all([billStatus(month), Bill.find({ active: false }).lean()]);
    res.json({ month, bills: status, inactive });
  })
);

const clean = (b) => {
  const data = {};
  if (b.name !== undefined) data.name = String(b.name).trim();
  if (b.category !== undefined) data.category = String(b.category).trim();
  if (b.note !== undefined) data.note = String(b.note).trim();
  if (b.amount !== undefined) data.amount = Math.max(0, Math.round(Number(b.amount) || 0));
  if (b.dueDay !== undefined) {
    const d = Number(b.dueDay);
    if (!(d >= 1 && d <= 31)) throw fail(400, 'Due day must be between 1 and 31');
    data.dueDay = d;
  }
  if (b.active !== undefined) data.active = Boolean(b.active);
  return data;
};

router.post(
  '/',
  ah(async (req, res) => {
    const data = clean(req.body);
    if (!data.name) throw fail(400, 'Please enter the bill name');
    if (!data.category) throw fail(400, 'Choose a category');
    if (!data.dueDay) throw fail(400, 'Enter the due day of the month');
    res.status(201).json({ bill: await Bill.create({ ...data, createdBy: req.staff._id }) });
  })
);

router.patch(
  '/:id',
  ah(async (req, res) => {
    const bill = await Bill.findByIdAndUpdate(req.params.id, clean(req.body), { returnDocument: 'after', runValidators: true });
    if (!bill) throw fail(404, 'Bill not found');
    res.json({ bill });
  })
);

// Pay this month's bill: POST /api/bills/:id/pay { month, amount, mode, date }
router.post(
  '/:id/pay',
  ah(async (req, res) => {
    const bill = await Bill.findById(req.params.id);
    if (!bill) throw fail(404, 'Bill not found');
    const month = isMonth(req.body.month) ? req.body.month : istDay().slice(0, 7);
    const already = await Transaction.exists({ bill: bill._id, billMonth: month, status: { $in: ['approved', 'pending'] } });
    if (already) throw fail(409, 'This bill is already paid for this month');
    const t = await createTransaction(req, {
      kind: 'expense',
      date: req.body.date,
      amount: req.body.amount || bill.amount,
      mode: req.body.mode,
      category: bill.category,
      description: `${bill.name} – ${month}`,
      bill: bill._id,
      billMonth: month,
    });
    res.status(201).json({ transaction: t });
  })
);

export default router;
