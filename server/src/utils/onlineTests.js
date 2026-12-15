// Shared logic for online tests: grading, auto-submit and copying scores into Tests & marks
import Attempt from '../models/Attempt.js';
import Student from '../models/Student.js';
import Test from '../models/Test.js';
import { istDay } from './time.js';

export const GRACE_MS = 15_000; // small allowance for slow internet at the deadline

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const round1 = (n) => Math.round(n * 10) / 10;

// Students who should take this test
const idOf = (x) => (x && x._id ? x._id : x);

export function testStudentsFilter(test, batchId) {
  const filter = { status: 'approved', active: true, batch: batchId ? batchId : { $in: test.batches.map(idOf) } };
  if (test.course) filter.course = idOf(test.course);
  return filter;
}

// Score an MCQ attempt and mark it submitted
export async function gradeAttempt(attempt, test, { auto = false } = {}) {
  if (attempt.submittedAt) return attempt;
  let correct = 0;
  for (const item of test.items) {
    if (attempt.answers.get(String(item._id)) === item.correct) correct += 1;
  }
  attempt.correctCount = correct;
  attempt.score = round1(correct * test.marksPerQuestion);
  attempt.submittedAt = new Date();
  attempt.autoSubmitted = auto;
  await attempt.save();
  return attempt;
}

// If the time is over and the student never pressed Submit, submit it now
export async function finalizeIfExpired(attempt, test) {
  if (attempt && !attempt.submittedAt && attempt.deadline && Date.now() > attempt.deadline.getTime() + GRACE_MS) {
    await gradeAttempt(attempt, test, { auto: true });
  }
  return attempt;
}

// Submit every expired attempt of a test (used when results are opened)
export async function finalizeAll(test) {
  if (test.kind !== 'mcq') return;
  const open = await Attempt.find({ onlineTest: test._id, submittedAt: null, deadline: { $lt: new Date(Date.now() - GRACE_MS) } });
  for (const a of open) await gradeAttempt(a, test, { auto: true });
}

// Copy scores into "Tests & marks" (one Test per batch), so they show in marks, rank and reports.
// After the window closes, students who did not attempt are marked Absent.
export async function syncToMarks(test) {
  const ended = test.endAt.getTime() <= Date.now();
  const done = await Attempt.find({ onlineTest: test._id, score: { $ne: null } })
    .populate('student', 'batch')
    .lean();
  for (const batchId of test.batches) {
    const id = String(batchId._id || batchId);
    const inBatch = done.filter((a) => a.student && String(a.student.batch) === id);
    const marks = inBatch.map((a) => ({ student: a.student._id, marks: a.score, absent: false }));
    if (ended) {
      const all = await Student.find(testStudentsFilter(test, id)).select('_id').lean();
      const tookIt = new Set(inBatch.map((a) => String(a.student._id)));
      for (const s of all) if (!tookIt.has(String(s._id))) marks.push({ student: s._id, absent: true });
    }
    if (!marks.length) continue;
    await Test.findOneAndUpdate(
      { onlineTest: test._id, batch: id },
      {
        $set: {
          title: `${test.title} (online)`,
          date: istDay(test.startAt),
          maxMarks: Math.min(1000, test.totalMarks),
          course: test.course ? idOf(test.course) : undefined,
          marks,
          updatedBy: idOf(test.createdBy),
        },
        $setOnInsert: { createdBy: idOf(test.createdBy) },
      },
      { upsert: true, runValidators: true }
    );
  }
}
