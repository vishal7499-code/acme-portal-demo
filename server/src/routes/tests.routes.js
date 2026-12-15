// Weekly tests and marks
import { Router } from 'express';
import Test from '../models/Test.js';
import Student from '../models/Student.js';
import Course from '../models/Course.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { isApprover, myBatchIds, assertBatch } from '../utils/scope.js';
import { istDay, isDay } from '../utils/time.js';

const router = Router();
router.use(protect, staff());

export function testStats(test) {
  const present = test.marks.filter((m) => !m.absent && typeof m.marks === 'number');
  const total = present.reduce((t, m) => t + m.marks, 0);
  return {
    entered: test.marks.length,
    appeared: present.length,
    average: present.length ? Math.round((total / present.length) * 10) / 10 : null,
    highest: present.length ? Math.max(...present.map((m) => m.marks)) : null,
  };
}

const testStudents = (test) => {
  const filter = { batch: test.batch._id || test.batch, status: 'approved', active: true };
  if (test.course) filter.course = test.course._id || test.course;
  return Student.find(filter).select('name studentId course').populate('course', 'name').sort({ name: 1 });
};

// GET /api/tests?batch=<id>
router.get(
  '/',
  ah(async (req, res) => {
    const filter = {};
    if (req.query.batch) filter.batch = (await assertBatch(req, req.query.batch))._id;
    else if (!isApprover(req)) filter.batch = { $in: await myBatchIds(req) };
    const tests = await Test.find(filter)
      .populate('batch', 'name')
      .populate('course', 'name')
      .populate('createdBy', 'name')
      .sort({ date: -1, createdAt: -1 })
      .limit(200);
    res.json({ tests: tests.map((t) => ({ ...t.toObject(), marks: undefined, stats: testStats(t) })) });
  })
);

router.post(
  '/',
  ah(async (req, res) => {
    const { title, batch: batchId, course, date, maxMarks } = req.body;
    if (!title || !String(title).trim()) throw fail(400, 'Please enter the test name');
    const day = isDay(date) ? date : istDay();
    const max = Number(maxMarks);
    if (!(max >= 1 && max <= 1000)) throw fail(400, 'Maximum marks must be between 1 and 1000');
    const batch = await assertBatch(req, batchId);
    if (course && !(await Course.exists({ _id: course }))) throw fail(400, 'Course not found');
    const test = await Test.create({
      title: String(title).trim(),
      batch: batch._id,
      course: course || undefined,
      date: day,
      maxMarks: max,
      createdBy: req.staff._id,
    });
    res.status(201).json({ test });
  })
);

// One test with its students, for marks entry
router.get(
  '/:id',
  ah(async (req, res) => {
    const test = await Test.findById(req.params.id).populate('batch', 'name').populate('course', 'name').populate('createdBy', 'name').populate('updatedBy', 'name');
    if (!test) throw fail(404, 'Test not found');
    await assertBatch(req, test.batch._id);
    res.json({ test, students: await testStudents(test), stats: testStats(test) });
  })
);

// PUT /api/tests/:id/marks { marks: [{ student, marks, absent }] }
router.put(
  '/:id/marks',
  ah(async (req, res) => {
    const test = await Test.findById(req.params.id);
    if (!test) throw fail(404, 'Test not found');
    await assertBatch(req, test.batch);
    const allowed = new Set((await testStudents(test)).map((s) => String(s._id)));

    const clean = [];
    for (const m of req.body.marks || []) {
      if (!allowed.has(String(m.student))) continue;
      if (m.absent) {
        clean.push({ student: m.student, absent: true });
        continue;
      }
      if (m.marks === '' || m.marks === null || m.marks === undefined) continue; // not entered yet
      const n = Number(m.marks);
      if (!(n >= 0 && n <= test.maxMarks)) throw fail(400, `Marks must be between 0 and ${test.maxMarks}`);
      clean.push({ student: m.student, marks: Math.round(n * 10) / 10, absent: false });
    }
    test.marks = clean;
    test.updatedBy = req.staff._id;
    await test.save();
    res.json({ ok: true, stats: testStats(test) });
  })
);

router.patch(
  '/:id',
  ah(async (req, res) => {
    const test = await Test.findById(req.params.id);
    if (!test) throw fail(404, 'Test not found');
    await assertBatch(req, test.batch);
    if (req.body.title !== undefined) test.title = String(req.body.title).trim();
    if (isDay(req.body.date)) test.date = req.body.date;
    if (req.body.maxMarks !== undefined) {
      const max = Number(req.body.maxMarks);
      if (test.marks.some((m) => m.marks > max)) throw fail(400, 'Some marks are higher than the new maximum');
      test.maxMarks = max;
    }
    test.updatedBy = req.staff._id;
    await test.save();
    res.json({ test });
  })
);

// A test can be deleted only while no marks are entered
router.delete(
  '/:id',
  ah(async (req, res) => {
    const test = await Test.findById(req.params.id);
    if (!test) throw fail(404, 'Test not found');
    await assertBatch(req, test.batch);
    if (test.marks.length) throw fail(400, 'Marks are already entered. This test cannot be deleted.');
    await test.deleteOne();
    res.json({ ok: true });
  })
);

export default router;
