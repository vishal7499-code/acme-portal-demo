import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Student from '../models/Student.js';

// kind: 'staff' or 'student'
export const signToken = (id, kind) =>
  jwt.sign({ id, kind }, process.env.JWT_SECRET, { expiresIn: kind === 'student' ? '2h' : '7d' });

// Checks the token and loads the staff member or student
export async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Please login first' });

    const { id, kind } = jwt.verify(token, process.env.JWT_SECRET);
    if (kind === 'staff') {
      const user = await User.findById(id);
      if (!user || !user.active) return res.status(401).json({ message: 'Account not active' });
      req.staff = user;
    } else if (kind === 'student') {
      const student = await Student.findOne({ _id: id, status: 'approved', active: true });
      if (!student) return res.status(401).json({ message: 'Account not active' });
      req.student = student;
    } else {
      return res.status(401).json({ message: 'Invalid session' });
    }
    next();
  } catch {
    res.status(401).json({ message: 'Session expired. Please login again' });
  }
}

// staff()                -> any staff member
// staff('owner','admin') -> only those roles
export const staff =
  (...roles) =>
  (req, res, next) => {
    if (!req.staff) return res.status(403).json({ message: 'Staff only' });
    if (roles.length && !roles.includes(req.staff.role)) return res.status(403).json({ message: 'You do not have permission for this' });
    next();
  };

export const studentOnly = (req, res, next) => {
  if (!req.student) return res.status(403).json({ message: 'Students only' });
  next();
};
