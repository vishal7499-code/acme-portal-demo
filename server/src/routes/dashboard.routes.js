import { Router } from 'express';
import mongoose from 'mongoose';
import Student from '../models/Student.js';
import Batch from '../models/Batch.js';
import Enquiry from '../models/Enquiry.js';
import Payment from '../models/Payment.js';
import Attendance from '../models/Attendance.js';
import StaffAttendance from '../models/StaffAttendance.js';
import Leave from '../models/Leave.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import { billStatus } from './bills.routes.js';
import { istDay, istStart, istEnd } from '../utils/time.js';
import { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah } from '../utils/http.js';

const router = Router();
router.use(protect, staff());

router.get(
  '/',
  ah(async (req, res) => {
    const day = istDay();
    const today = istStart(day);

    // Batches whose attendance is not marked yet today (not on Sunday)
    const sunday = new Date(`${day}T12:00:00+05:30`).getUTCDay() === 0;
    const markedToday = sunday ? [] : (await Attendance.find({ date: day }).distinct('batch')).map(String);
    const unmarked = async (filter) =>
      sunday ? 0 : (await Batch.find({ ...filter, active: true }).distinct('_id')).filter((id) => !markedToday.includes(String(id))).length;

    // My own check-in today
    const myToday = await StaffAttendance.findOne({ user: req.staff._id, date: day }).select('status inTime outTime');

    if (APPROVERS.includes(req.staff.role)) {
      const [pending, students, batches, newEnquiries, todayEnquiries, demoBookings] = await Promise.all([
        Student.countDocuments({ status: 'pending' }),
        Student.countDocuments({ status: 'approved', active: true }),
        Batch.countDocuments({ active: true }),
        Enquiry.countDocuments({ status: 'new' }),
        Enquiry.countDocuments({ createdAt: { $gte: today } }),
        Enquiry.countDocuments({ type: 'demo', status: 'new' }),
      ]);
      // Database size, to stay inside the 512 MB free tier
      let storageMB = null;
      try {
        const s = await mongoose.connection.db.stats();
        storageMB = Math.round(((s.dataSize + s.indexSize) / 1024 / 1024) * 10) / 10;
      } catch {
        storageMB = null;
      }
      const [pendingFees, todayRows] = await Promise.all([
        Payment.countDocuments({ status: 'pending' }),
        Payment.aggregate([
          { $match: { status: 'approved', paidOn: { $gte: today, $lte: istEnd(day) } } },
          { $group: { _id: '$mode', amount: { $sum: '$amount' } } },
        ]),
      ]);
      const todayCollection = { cash: 0, 'online-p': 0, 'online-v': 0, total: 0 };
      for (const r of todayRows) {
        todayCollection[r._id] = r.amount;
        todayCollection.total += r.amount;
      }
      const attendancePending = await unmarked({});
      const [pendingLeaves, pendingAccounts, bills, activeStaff, staffMarked] = await Promise.all([
        Leave.countDocuments({ status: 'pending' }),
        Transaction.countDocuments({ status: 'pending' }),
        billStatus(day.slice(0, 7)),
        User.countDocuments({ active: true }),
        sunday ? 0 : StaffAttendance.countDocuments({ date: day }),
      ]);
      return res.json({
        role: req.staff.role, pending, students, batches, newEnquiries, todayEnquiries, demoBookings, storageMB, pendingFees, todayCollection, attendancePending,
        pendingLeaves, pendingAccounts, sunday, myToday,
        billsOverdue: bills.filter((b) => b.state === 'overdue').length,
        billsDueSoon: bills.filter((b) => b.state === 'due-soon').length,
        staffNotMarked: sunday ? 0 : Math.max(0, activeStaff - staffMarked),
      });
    }

    const ids = await Batch.find({ faculty: req.staff._id }).distinct('_id');
    const [myStudents, myPending, newEnquiries, myPendingFees] = await Promise.all([
      Student.countDocuments({ batch: { $in: ids }, status: 'approved', active: true }),
      Student.countDocuments({ createdBy: req.staff._id, status: 'pending' }),
      Enquiry.countDocuments({ status: 'new' }),
      Payment.countDocuments({ createdBy: req.staff._id, status: 'pending' }),
    ]);
    const attendancePending = await unmarked({ faculty: req.staff._id });
    const myPendingEntries = await Transaction.countDocuments({ createdBy: req.staff._id, status: 'pending' });
    res.json({ role: req.staff.role, myBatches: ids.length, myStudents, myPending, newEnquiries, myPendingFees: myPendingFees + myPendingEntries, attendancePending, sunday, myToday });
  })
);

export default router;
