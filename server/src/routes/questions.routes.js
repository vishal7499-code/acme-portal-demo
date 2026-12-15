// MCQ question bank (staff). Questions are shared by course; any teacher can use them.
import { Router } from 'express';
import mongoose from 'mongoose';
import Question from '../models/Question.js';
import Course from '../models/Course.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail, escapeRegex } from '../utils/http.js';
import { isApprover } from '../utils/scope.js';

const router = Router();
router.use(protect, staff());

function clean(b) {
  const data = {};
  if (b.course !== undefined) data.course = b.course;
  if (b.chapter !== undefined) data.chapter = String(b.chapter || '').trim() || 'General';
  if (b.text !== undefined) data.text = String(b.text).trim();
  if (b.explanation !== undefined) data.explanation = String(b.explanation || '').trim();
  if (b.options !== undefined) data.options = (b.options || []).map((o) => String(o ?? '').trim()).filter(Boolean);
  if (b.correct !== undefined) data.correct = Number(b.correct);
  return data;
}

// GET /api/questions?course=<id>&chapter=MS%20Word&q=table
router.get(
  '/',
  ah(async (req, res) => {
    const filter = { active: true };
    if (req.query.course) filter.course = req.query.course;
    if (req.query.chapter) filter.chapter = req.query.chapter;
    if (req.query.q) filter.text = new RegExp(escapeRegex(req.query.q), 'i');
    const questions = await Question.find(filter).populate('createdBy', 'name').sort({ chapter: 1, createdAt: 1 }).limit(1000);
    res.json({ questions });
  })
);

// Chapters of a course with question counts
router.get(
  '/chapters',
  ah(async (req, res) => {
    if (!req.query.course) throw fail(400, 'Choose a course');
    const rows = await Question.aggregate([
      { $match: { course: new mongoose.Types.ObjectId(String(req.query.course)), active: true } },
      { $group: { _id: '$chapter', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    res.json({ chapters: rows.map((r) => ({ chapter: r._id, count: r.count })) });
  })
);

router.post(
  '/',
  ah(async (req, res) => {
    const data = clean(req.body);
    if (!(await Course.exists({ _id: data.course }))) throw fail(400, 'Choose a course');
    const question = await Question.create({ ...data, createdBy: req.staff._id });
    res.status(201).json({ question });
  })
);

// Bulk import from CSV (the browser reads the file and sends the rows)
// POST /api/questions/import { course, rows: [{ chapter, question, a, b, c, d, answer, explanation }] }
router.post(
  '/import',
  ah(async (req, res) => {
    const { course, rows = [] } = req.body;
    if (!(await Course.exists({ _id: course }))) throw fail(400, 'Choose a course');
    if (!Array.isArray(rows) || !rows.length) throw fail(400, 'The file has no questions');
    if (rows.length > 1000) throw fail(400, 'Import at most 1000 questions at a time');

    const docs = [];
    const errors = [];
    rows.forEach((r, i) => {
      const line = i + 2; // row 1 is the header
      const options = [r.a, r.b, r.c, r.d].map((o) => String(o ?? '').trim()).filter(Boolean);
      const ans = String(r.answer ?? '').trim().toUpperCase();
      let correct = 'ABCD'.indexOf(ans);
      if (correct < 0 && /^[1-4]$/.test(ans)) correct = Number(ans) - 1;
      if (correct < 0) correct = options.findIndex((o) => o.toUpperCase() === ans); // answer written as the option text
      const text = String(r.question ?? '').trim();
      if (!text) return errors.push(`Row ${line}: question is empty`);
      if (options.length < 2) return errors.push(`Row ${line}: needs at least 2 options`);
      if (correct < 0 || correct >= options.length) return errors.push(`Row ${line}: answer must be A, B, C or D`);
      docs.push({
        course,
        chapter: String(r.chapter ?? '').trim() || 'General',
        text,
        options,
        correct,
        explanation: String(r.explanation ?? '').trim(),
        createdBy: req.staff._id,
      });
    });
    if (docs.length) await Question.insertMany(docs);
    res.status(201).json({ imported: docs.length, errors: errors.slice(0, 50), errorCount: errors.length });
  })
);

async function editable(req) {
  const q = await Question.findById(req.params.id);
  if (!q) throw fail(404, 'Question not found');
  if (!isApprover(req) && !q.createdBy.equals(req.staff._id)) throw fail(403, 'You can change only questions you added');
  return q;
}

router.patch(
  '/:id',
  ah(async (req, res) => {
    const q = await editable(req);
    Object.assign(q, clean(req.body));
    await q.save();
    res.json({ question: q });
  })
);

// Remove from the bank (tests that already used it keep their own copy)
router.delete(
  '/:id',
  ah(async (req, res) => {
    const q = await editable(req);
    q.active = false;
    await q.save();
    res.json({ ok: true });
  })
);

export default router;
