// Owner/admin manage staff accounts
import { Router } from 'express';
import User, { APPROVERS } from '../models/User.js';
import { protect, staff } from '../middleware/auth.js';
import { ah, fail, MOBILE } from '../utils/http.js';

const router = Router();
router.use(protect, staff(...APPROVERS));

router.get(
  '/',
  ah(async (req, res) => {
    const users = await User.find().select('name mobile role active createdAt').sort({ role: 1, name: 1 });
    res.json({ users });
  })
);

router.post(
  '/',
  ah(async (req, res) => {
    const { name, mobile, password, role = 'faculty' } = req.body;
    if (!['faculty', 'admin'].includes(role)) throw fail(400, 'Role must be faculty or admin');
    if (role === 'admin' && req.staff.role !== 'owner') throw fail(403, 'Only the owner can add an admin');
    if (!name || name.trim().length < 2) throw fail(400, 'Please enter the name');
    if (!MOBILE.test(mobile || '')) throw fail(400, 'Enter a valid 10-digit mobile number');
    if (await User.exists({ mobile })) throw fail(409, 'This mobile number already has an account');
    const user = await User.create({ name: name.trim(), mobile, password, role });
    res.status(201).json({ user: { _id: user._id, name: user.name, mobile: user.mobile, role: user.role, active: user.active } });
  })
);

// Activate / deactivate, or set a new password
router.patch(
  '/:id',
  ah(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw fail(404, 'Staff member not found');
    if (user.role === 'owner' && req.staff.role !== 'owner') throw fail(403, 'Only the owner can change the owner account');
    if (user.role === 'admin' && req.staff.role !== 'owner' && !user._id.equals(req.staff._id)) {
      throw fail(403, 'Only the owner can change an admin account');
    }
    if (req.body.active !== undefined) {
      if (user._id.equals(req.staff._id)) throw fail(400, 'You cannot deactivate yourself');
      user.active = Boolean(req.body.active);
    }
    if (req.body.password) user.password = req.body.password;
    await user.save();
    res.json({ ok: true });
  })
);

export default router;
