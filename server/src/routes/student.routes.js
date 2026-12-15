// The logged-in student's own data
import { Router } from 'express';
import Result from '../models/Result.js';
import Payment from '../models/Payment.js';
import Attendance from '../models/Attendance.js';
import Test from '../models/Test.js';
import LecturePlan from '../models/LecturePlan.js';
import Material from '../models/Material.js';
import MaterialProgress from '../models/MaterialProgress.js';
import { istDay } from '../utils/time.js';
import { protect, studentOnly } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';

const router = Router();
router.use(protect, studentOnly);

router.get(
  '/me',
  ah(async (req, res) => {
    await req.student.populate([
      { path: 'course', select: 'name duration' },
      { path: 'batch', select: 'name timing lab' },
    ]);
    const s = req.student;
    res.json({
      student: {
        name: s.name,
        fatherName: s.fatherName,
        studentId: s.studentId,
        mobile: s.mobile,
        course: s.course,
        batch: s.batch,
        session: s.session,
        admissionDate: s.admissionDate,
        totalFee: s.totalFee,
      },
    });
  })
);

router.post(
  '/results',
  ah(async (req, res) => {
    const { kind, mode, wpm, accuracy, score, total, topic } = req.body;
    if (!['typing', 'quiz'].includes(kind)) throw fail(400, 'kind must be typing or quiz');
    const data = { student: req.student._id, kind };
    if (kind === 'typing') Object.assign(data, { mode, wpm: Number(wpm), accuracy: Number(accuracy) });
    else Object.assign(data, { topic, score: Number(score), total: Number(total) });
    res.status(201).json({ result: await Result.create(data) });
  })
);

router.get(
  '/results',
  ah(async (req, res) => {
    const results = await Result.find({ student: req.student._id }).sort({ createdAt: -1 }).limit(50);
    res.json({ results });
  })
);

router.get(
  '/summary',
  ah(async (req, res) => {
    const student = req.student._id;
    const [typing] = await Result.aggregate([
      { $match: { student, kind: 'typing' } },
      { $group: { _id: null, tests: { $sum: 1 }, bestWpm: { $max: '$wpm' }, avgAccuracy: { $avg: '$accuracy' } } },
    ]);
    const [quiz] = await Result.aggregate([
      { $match: { student, kind: 'quiz' } },
      { $group: { _id: null, quizzes: { $sum: 1 }, score: { $sum: '$score' }, total: { $sum: '$total' } } },
    ]);
    res.json({
      tests: typing?.tests || 0,
      bestWpm: typing?.bestWpm || 0,
      avgAccuracy: Math.round(typing?.avgAccuracy || 0),
      quizzes: quiz?.quizzes || 0,
      quizPercent: quiz?.total ? Math.round((100 * quiz.score) / quiz.total) : 0,
    });
  })
);

// Own attendance: overall %, and day-by-day for one month (?month=2026-12)
router.get(
  '/attendance',
  ah(async (req, res) => {
    const me = String(req.student._id);
    const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : istDay().slice(0, 7);
    const records = await Attendance.find({ 'entries.student': req.student._id }).select('date entries').sort({ date: -1 }).lean();
    const all = records.map((r) => ({ date: r.date, status: r.entries.find((e) => String(e.student) === me)?.status }));
    const count = (list, s) => list.filter((d) => d.status === s).length;
    const summary = (list) => {
      const P = count(list, 'P'), A = count(list, 'A'), L = count(list, 'L');
      return { P, A, L, percent: P + A + L ? Math.round((100 * P) / (P + A + L)) : null };
    };
    const days = all.filter((d) => d.date.startsWith(month));
    res.json({ month, overall: summary(all), monthSummary: summary(days), days });
  })
);

// Own test marks with class average, highest and rank
router.get(
  '/marks',
  ah(async (req, res) => {
    const me = String(req.student._id);
    const tests = await Test.find({ 'marks.student': req.student._id }).populate('course', 'name').sort({ date: -1 }).lean();
    res.json({
      tests: tests.map((t) => {
        const mine = t.marks.find((m) => String(m.student) === me);
        const present = t.marks.filter((m) => !m.absent && typeof m.marks === 'number');
        const avg = present.length ? present.reduce((s, m) => s + m.marks, 0) / present.length : null;
        const rank = mine && !mine.absent ? present.filter((m) => m.marks > mine.marks).length + 1 : null;
        return {
          _id: t._id,
          title: t.title,
          date: t.date,
          maxMarks: t.maxMarks,
          marks: mine?.absent ? null : mine?.marks,
          absent: Boolean(mine?.absent),
          average: avg === null ? null : Math.round(avg * 10) / 10,
          highest: present.length ? Math.max(...present.map((m) => m.marks)) : null,
          rank,
          outOf: present.length,
        };
      }),
    });
  })
);

// Class diary: topics taught in the student's batch
router.get(
  '/diary',
  ah(async (req, res) => {
    const topics = await LecturePlan.find({ batch: req.student.batch, status: 'done' })
      .select('date topic notes faculty')
      .populate('faculty', 'name')
      .sort({ date: -1, createdAt: -1 })
      .limit(40);
    res.json({ topics });
  })
);

// Study material for the student's batch, with their own progress
router.get(
  '/materials',
  ah(async (req, res) => {
    const materials = await Material.find({ batches: req.student.batch, active: true })
      .select('title description type url chapter order createdAt createdBy')
      .populate('createdBy', 'name')
      .sort({ chapter: 1, order: 1, createdAt: 1 })
      .lean();
    const rows = await MaterialProgress.find({ student: req.student._id, material: { $in: materials.map((m) => m._id) } }).lean();
    const map = Object.fromEntries(rows.map((r) => [String(r.material), r]));
    res.json({
      materials: materials.map((m) => ({
        ...m,
        opened: Boolean(map[String(m._id)]?.firstOpenedAt),
        completed: Boolean(map[String(m._id)]?.completedAt),
      })),
    });
  })
);

async function myMaterial(req) {
  const m = await Material.findOne({ _id: req.params.id, batches: req.student.batch, active: true }).select('_id');
  if (!m) throw fail(404, 'Material not found');
  return m;
}

router.post(
  '/materials/:id/open',
  ah(async (req, res) => {
    const m = await myMaterial(req);
    const now = new Date();
    await MaterialProgress.updateOne(
      { student: req.student._id, material: m._id },
      { $set: { lastOpenedAt: now }, $setOnInsert: { firstOpenedAt: now } },
      { upsert: true }
    );
    res.json({ ok: true });
  })
);

// { done: true } marks completed, { done: false } removes the tick
router.post(
  '/materials/:id/complete',
  ah(async (req, res) => {
    const m = await myMaterial(req);
    const now = new Date();
    const update = req.body.done === false
      ? { $unset: { completedAt: 1 }, $setOnInsert: { firstOpenedAt: now } }
      : { $set: { completedAt: now }, $setOnInsert: { firstOpenedAt: now } };
    await MaterialProgress.updateOne({ student: req.student._id, material: m._id }, update, { upsert: true });
    res.json({ ok: true });
  })
);

// The student's own fee account (pending/rejected entries are not shown)
router.get(
  '/fees',
  ah(async (req, res) => {
    const payments = await Payment.find({ student: req.student._id, status: { $in: ['approved', 'cancelled'] } })
      .select('amount mode paidOn status receiptNo')
      .sort({ paidOn: -1, createdAt: -1 });
    const paid = payments.filter((p) => p.status === 'approved').reduce((t, p) => t + p.amount, 0);
    const totalFee = req.student.totalFee || 0;
    res.json({ totalFee, paid, due: Math.max(0, totalFee - paid), payments });
  })
);

export default router;
