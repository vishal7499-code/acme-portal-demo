// Lecture planner: topics per class. No approval; teachers can move, skip or delete their own topics.
import { Router } from 'express';
import LecturePlan from '../models/LecturePlan.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { isApprover, assertBatch } from '../utils/scope.js';
import { isDay } from '../utils/time.js';

const router = Router();
router.use(protect, staff());

// GET /api/planner?from=2026-12-07&to=2026-12-12&faculty=<id>
router.get(
  '/',
  ah(async (req, res) => {
    const filter = {};
    if (!isApprover(req)) filter.faculty = req.staff._id;
    else if (req.query.faculty) filter.faculty = req.query.faculty;
    if (req.query.batch) filter.batch = req.query.batch;
    if (isDay(req.query.from) || isDay(req.query.to)) {
      filter.date = {};
      if (isDay(req.query.from)) filter.date.$gte = req.query.from;
      if (isDay(req.query.to)) filter.date.$lte = req.query.to;
    }
    const plans = await LecturePlan.find(filter).populate('batch', 'name timing').populate('faculty', 'name').sort({ date: 1, createdAt: 1 }).limit(500);
    res.json({ plans });
  })
);

router.post(
  '/',
  ah(async (req, res) => {
    const { batch: batchId, date, topic, notes } = req.body;
    if (!isDay(date)) throw fail(400, 'Choose a date');
    if (!topic || !String(topic).trim()) throw fail(400, 'Please write the topic');
    const batch = await assertBatch(req, batchId);
    const plan = await LecturePlan.create({ faculty: req.staff._id, batch: batch._id, date, topic, notes });
    res.status(201).json({ plan });
  })
);

async function ownPlan(req) {
  const plan = await LecturePlan.findById(req.params.id);
  if (!plan) throw fail(404, 'Topic not found');
  if (!isApprover(req) && !plan.faculty.equals(req.staff._id)) throw fail(403, 'You can change only your own topics');
  return plan;
}

router.patch(
  '/:id',
  ah(async (req, res) => {
    const plan = await ownPlan(req);
    if (req.body.topic !== undefined) plan.topic = req.body.topic;
    if (req.body.notes !== undefined) plan.notes = req.body.notes;
    if (isDay(req.body.date)) plan.date = req.body.date;
    if (['planned', 'done', 'skipped'].includes(req.body.status)) plan.status = req.body.status;
    await plan.save();
    res.json({ plan });
  })
);

router.delete(
  '/:id',
  ah(async (req, res) => {
    const plan = await ownPlan(req);
    await plan.deleteOne();
    res.json({ ok: true });
  })
);

export default router;
