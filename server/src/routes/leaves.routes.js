// Staff leave requests. Approved leave marks those working days as "L" in staff attendance.
import { Router } from 'express';
import Leave, { LEAVE_TYPES } from '../models/Leave.js';
import StaffAttendance from '../models/StaffAttendance.js';
import { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail } from '../utils/http.js';
import { isApprover } from '../utils/scope.js';
import { isDay, workingDays } from '../utils/time.js';

const router = Router();
router.use(protect, staff());

router.get(
  '/',
  ah(async (req, res) => {
    const filter = isApprover(req) && req.query.all === '1' ? {} : { user: req.staff._id };
    if (['pending', 'approved', 'rejected', 'cancelled'].includes(req.query.status)) filter.status = req.query.status;
    const leaves = await Leave.find(filter).populate('user', 'name').populate('decidedBy', 'name').sort({ createdAt: -1 }).limit(300);
    res.json({ leaves });
  })
);

router.post(
  '/',
  ah(async (req, res) => {
    const { from, to, type = 'casual', reason } = req.body;
    if (!isDay(from) || !isDay(to)) throw fail(400, 'Choose the from and to dates');
    if (to < from) throw fail(400, '"To" date cannot be before "From" date');
    if (!LEAVE_TYPES.includes(type)) throw fail(400, 'Choose the leave type');
    if (!reason || String(reason).trim().length < 3) throw fail(400, 'Please write the reason');
    const days = workingDays(from, to).length;
    if (!days) throw fail(400, 'These dates have no working days (Sunday is already off)');
    if (days > 60) throw fail(400, 'Leave cannot be more than 60 working days');
    const overlap = await Leave.exists({ user: req.staff._id, status: { $in: ['pending', 'approved'] }, from: { $lte: to }, to: { $gte: from } });
    if (overlap) throw fail(409, 'You already have a leave request for these dates');
    const leave = await Leave.create({ user: req.staff._id, from, to, days, type, reason });
    res.status(201).json({ leave });
  })
);

router.post(
  '/:id/approve',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const leave = await Leave.findById(req.params.id);
    if (!leave) throw fail(404, 'Leave not found');
    if (leave.status !== 'pending') throw fail(400, 'Only pending requests can be approved');
    leave.status = 'approved';
    leave.decidedBy = req.staff._id;
    leave.decidedAt = new Date();
    leave.decisionNote = req.body.note;
    await leave.save();
    // Mark each working day as Leave, but never overwrite a day the person was present
    for (const date of workingDays(leave.from, leave.to)) {
      await StaffAttendance.updateOne(
        { user: leave.user, date, status: { $nin: ['P', 'H'] } },
        { $set: { status: 'L', note: `Leave approved (${leave.type})`, markedBy: req.staff._id } },
        { upsert: true }
      ).catch((err) => {
        if (err.code !== 11000) throw err; // a P/H record already exists: keep it
      });
    }
    res.json({ leave });
  })
);

router.post(
  '/:id/reject',
  staff(...APPROVERS),
  ah(async (req, res) => {
    const leave = await Leave.findById(req.params.id);
    if (!leave) throw fail(404, 'Leave not found');
    if (leave.status !== 'pending') throw fail(400, 'Only pending requests can be rejected');
    leave.status = 'rejected';
    leave.decidedBy = req.staff._id;
    leave.decidedAt = new Date();
    leave.decisionNote = req.body.note;
    await leave.save();
    res.json({ leave });
  })
);

// Staff cancel their own pending request; owner/admin can also cancel approved leave
router.post(
  '/:id/cancel',
  ah(async (req, res) => {
    const leave = await Leave.findById(req.params.id);
    if (!leave) throw fail(404, 'Leave not found');
    const own = leave.user.equals(req.staff._id);
    if (leave.status === 'pending' && !own && !isApprover(req)) throw fail(403, 'Not your leave request');
    if (leave.status === 'approved' && !isApprover(req)) throw fail(403, 'Ask owner/admin to cancel approved leave');
    if (!['pending', 'approved'].includes(leave.status)) throw fail(400, 'This request is already closed');
    if (leave.status === 'approved') {
      await StaffAttendance.deleteMany({ user: leave.user, date: { $gte: leave.from, $lte: leave.to }, status: 'L' });
    }
    leave.status = 'cancelled';
    leave.decidedBy = req.staff._id;
    leave.decidedAt = new Date();
    await leave.save();
    res.json({ ok: true });
  })
);

export default router;
