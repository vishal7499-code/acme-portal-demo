// Staff: create online tests, see results, mark practical tests
import { Router } from 'express';
import OnlineTest from '../models/OnlineTest.js';
import Question from '../models/Question.js';
import Attempt from '../models/Attempt.js';
import Student from '../models/Student.js';
import Batch from '../models/Batch.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { isApprover, myBatchIds } from '../utils/scope.js';
import { shuffle, round1, finalizeAll, syncToMarks, testStudentsFilter } from '../utils/onlineTests.js';

const router = Router();
router.use(protect, staff());

async function checkBatches(req, batches) {
  const ids = [...new Set((Array.isArray(batches) ? batches : [batches]).filter(Boolean).map(String))];
  if (!ids.length) throw fail(400, 'Choose at least one batch');
  const found = await Batch.find({ _id: { $in: ids } }).select('faculty');
  if (found.length !== ids.length) throw fail(400, 'One of the batches was not found');
  if (!isApprover(req) && found.some((b) => !b.faculty.some((f) => f.equals(req.staff._id)))) {
    throw fail(403, 'You can give tests only to your own batches');
  }
  return ids;
}

async function loadTest(req) {
  const test = await OnlineTest.findById(req.params.id).populate('batches', 'name').populate('course', 'name').populate('createdBy', 'name');
  if (!test) throw fail(404, 'Test not found');
  if (!isApprover(req)) {
    const mine = (await myBatchIds(req)).map(String);
    const allowed = test.createdBy._id.equals(req.staff._id) || test.batches.some((b) => mine.includes(String(b._id)));
    if (!allowed) throw fail(403, 'This test is not for your batches');
  }
  return test;
}

const status = (t) => {
  const now = Date.now();
  if (now < t.startAt.getTime()) return 'upcoming';
  if (now <= t.endAt.getTime()) return 'live';
  return 'ended';
};

// List
router.get(
  '/',
  ah(async (req, res) => {
    const filter = {};
    if (!isApprover(req)) filter.$or = [{ batches: { $in: await myBatchIds(req) } }, { createdBy: req.staff._id }];
    const tests = await OnlineTest.find(filter)
      .select('-items')
      .populate('batches', 'name')
      .populate('course', 'name')
      .populate('createdBy', 'name')
      .sort({ startAt: -1 })
      .limit(200);
    const counts = await Attempt.aggregate([
      { $match: { onlineTest: { $in: tests.map((t) => t._id) } } },
      { $group: { _id: '$onlineTest', started: { $sum: 1 }, done: { $sum: { $cond: [{ $ifNull: ['$score', false] }, 1, 0] } } } },
    ]);
    const map = Object.fromEntries(counts.map((c) => [String(c._id), c]));
    res.json({
      tests: tests.map((t) => ({ ...t.toObject(), status: status(t), started: map[String(t._id)]?.started || 0, done: map[String(t._id)]?.done || 0 })),
    });
  })
);

// Create
// MCQ: { kind:'mcq', title, batches, course, startAt, endAt, durationMin, marksPerQuestion, questionIds?, random?: { chapters: [], count } }
// Practical: { kind:'practical', title, batches, course, startAt, endAt, tasks: [{ text, marks }] }
router.post(
  '/',
  ah(async (req, res) => {
    const b = req.body;
    if (!['mcq', 'practical'].includes(b.kind)) throw fail(400, 'Choose MCQ or Practical');
    if (!b.title || !String(b.title).trim()) throw fail(400, 'Please enter the test name');
    const startAt = new Date(b.startAt);
    const endAt = new Date(b.endAt);
    if (isNaN(startAt) || isNaN(endAt)) throw fail(400, 'Choose the start and end time');
    if (endAt <= startAt) throw fail(400, 'End time must be after the start time');
    const batches = await checkBatches(req, b.batches);

    const data = {
      title: String(b.title).trim(),
      kind: b.kind,
      instructions: b.instructions,
      batches,
      course: b.course || undefined,
      startAt,
      endAt,
      createdBy: req.staff._id,
    };

    if (b.kind === 'mcq') {
      const duration = Number(b.durationMin);
      if (!(duration >= 1 && duration <= 300)) throw fail(400, 'Time limit must be 1 to 300 minutes');
      const mpq = Number(b.marksPerQuestion) || 1;
      let questions;
      if (Array.isArray(b.questionIds) && b.questionIds.length) {
        questions = await Question.find({ _id: { $in: b.questionIds }, active: true });
      } else if (b.random?.count) {
        if (!b.course) throw fail(400, 'Choose the course for random questions');
        const filter = { course: b.course, active: true };
        if (Array.isArray(b.random.chapters) && b.random.chapters.length) filter.chapter = { $in: b.random.chapters };
        const pool = await Question.find(filter);
        const count = Number(b.random.count);
        if (pool.length < count) throw fail(400, `Only ${pool.length} questions available in the chosen chapters`);
        questions = shuffle(pool).slice(0, count);
      }
      if (!questions?.length) throw fail(400, 'Choose the questions for this test');
      Object.assign(data, {
        durationMin: duration,
        marksPerQuestion: mpq,
        items: questions.map((q) => ({ question: q._id, text: q.text, options: q.options, correct: q.correct, explanation: q.explanation })),
        totalMarks: round1(questions.length * mpq),
      });
    } else {
      const tasks = (b.tasks || [])
        .map((t) => ({ text: String(t.text || '').trim(), marks: Number(t.marks) }))
        .filter((t) => t.text);
      if (!tasks.length) throw fail(400, 'Add at least one task');
      if (tasks.some((t) => !(t.marks > 0))) throw fail(400, 'Every task needs marks');
      Object.assign(data, { tasks, totalMarks: round1(tasks.reduce((s, t) => s + t.marks, 0)) });
    }

    const test = await OnlineTest.create(data);
    res.status(201).json({ test });
  })
);

// Change the window (e.g. extend the end time). Other details are fixed once students start.
router.patch(
  '/:id',
  ah(async (req, res) => {
    const test = await loadTest(req);
    if (!isApprover(req) && !test.createdBy._id.equals(req.staff._id)) throw fail(403, 'Only the teacher who made it can change it');
    if (req.body.title !== undefined) test.title = String(req.body.title).trim();
    if (req.body.instructions !== undefined) test.instructions = req.body.instructions;
    if (req.body.startAt) test.startAt = new Date(req.body.startAt);
    if (req.body.endAt) test.endAt = new Date(req.body.endAt);
    if (test.endAt <= test.startAt) throw fail(400, 'End time must be after the start time');
    await test.save();
    res.json({ test });
  })
);

router.delete(
  '/:id',
  ah(async (req, res) => {
    const test = await loadTest(req);
    if (!isApprover(req) && !test.createdBy._id.equals(req.staff._id)) throw fail(403, 'Only the teacher who made it can delete it');
    if (await Attempt.exists({ onlineTest: test._id })) throw fail(400, 'Students have already started this test. It cannot be deleted.');
    await test.deleteOne();
    res.json({ ok: true });
  })
);

// Results: every student, their status and score; MCQ question analysis
router.get(
  '/:id/results',
  ah(async (req, res) => {
    const test = await loadTest(req);
    await finalizeAll(test);
    if (status(test) === 'ended') await syncToMarks(test);

    let batchIds = test.batches.map((b) => b._id);
    if (!isApprover(req)) {
      const mine = (await myBatchIds(req)).map(String);
      batchIds = batchIds.filter((id) => mine.includes(String(id)));
    }
    const [students, attempts] = await Promise.all([
      Student.find({ ...testStudentsFilter(test), batch: { $in: batchIds } }).select('name studentId batch').populate('batch', 'name').sort({ name: 1 }),
      Attempt.find({ onlineTest: test._id }).lean(),
    ]);
    const map = Object.fromEntries(attempts.map((a) => [String(a.student), a]));

    const rows = students.map((s) => {
      const a = map[String(s._id)];
      let state = 'not-started';
      if (test.kind === 'mcq') state = !a ? 'not-started' : a.submittedAt ? 'submitted' : 'in-progress';
      else state = a?.gradedAt ? 'graded' : 'not-graded';
      return {
        student: { _id: s._id, name: s.name, studentId: s.studentId, batch: s.batch?.name },
        state,
        score: a?.score ?? null,
        correctCount: a?.correctCount ?? null,
        submittedAt: a?.submittedAt || null,
        autoSubmitted: Boolean(a?.autoSubmitted),
        tabSwitches: a?.tabSwitches || 0,
        taskMarks: a?.taskMarks || [],
        remark: a?.remark || '',
      };
    });

    // Which questions most students got wrong
    let analysis = [];
    if (test.kind === 'mcq') {
      const submitted = attempts.filter((a) => a.submittedAt);
      analysis = test.items.map((item, i) => {
        const answered = submitted.filter((a) => a.answers && a.answers[String(item._id)] !== undefined);
        const right = submitted.filter((a) => a.answers && a.answers[String(item._id)] === item.correct).length;
        return {
          no: i + 1,
          text: item.text,
          correctOption: item.options[item.correct],
          attempted: answered.length,
          percentCorrect: submitted.length ? Math.round((100 * right) / submitted.length) : null,
        };
      });
    }

    const scores = rows.filter((r) => r.score !== null).map((r) => r.score);
    res.json({
      test,
      status: status(test),
      rows,
      analysis,
      summary: {
        students: rows.length,
        done: scores.length,
        average: scores.length ? round1(scores.reduce((s, n) => s + n, 0) / scores.length) : null,
        highest: scores.length ? Math.max(...scores) : null,
      },
    });
  })
);

// Mark a practical test: PUT /api/online-tests/:id/grade/:studentId { taskMarks: [{ task, marks }], remark }
router.put(
  '/:id/grade/:studentId',
  ah(async (req, res) => {
    const test = await loadTest(req);
    if (test.kind !== 'practical') throw fail(400, 'Only practical tests are marked by hand');
    const student = await Student.findOne({ _id: req.params.studentId, ...testStudentsFilter(test) });
    if (!student) throw fail(404, 'Student is not in this test');
    if (!isApprover(req)) {
      const mine = (await myBatchIds(req)).map(String);
      if (!mine.includes(String(student.batch))) throw fail(403, 'This student is not in your batches');
    }
    const given = Object.fromEntries((req.body.taskMarks || []).map((t) => [String(t.task), t.marks]));
    const taskMarks = test.tasks.map((t) => {
      const raw = given[String(t._id)];
      const m = raw === '' || raw === undefined || raw === null ? 0 : Number(raw);
      if (!(m >= 0 && m <= t.marks)) throw fail(400, `Marks for "${t.text.slice(0, 40)}" must be 0 to ${t.marks}`);
      return { task: String(t._id), marks: round1(m) };
    });
    const attempt = await Attempt.findOneAndUpdate(
      { onlineTest: test._id, student: student._id },
      {
        $set: {
          taskMarks,
          remark: req.body.remark,
          score: round1(taskMarks.reduce((s, t) => s + t.marks, 0)),
          gradedBy: req.staff._id,
          gradedAt: new Date(),
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
    await syncToMarks(test);
    res.json({ attempt });
  })
);

// Full test with answers (for the teacher)
router.get(
  '/:id',
  ah(async (req, res) => {
    res.json({ test: await loadTest(req) });
  })
);

export default router;
