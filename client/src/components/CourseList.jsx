import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { rupees } from '../utils/format.js';

export function useCourses() {
  const [courses, setCourses] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api
      .get('/public/courses')
      .then((r) => setCourses(r.data.courses))
      .catch(() => setError('Courses could not be loaded.'));
  }, []);
  return { courses, error };
}

export default function CourseList({ limit }) {
  const { courses, error } = useCourses();
  if (error) return <p className="note">{error}</p>;
  const list = limit ? courses.slice(0, limit) : courses;

  return (
    <div className="grid">
      {list.map((c) => (
        <article className="card course" key={c._id}>
          <h3>{c.name}</h3>
          {c.duration && <span className="tag">{c.duration}</span>}
          <p>{c.description}</p>
          <div className="course-foot">
            <b>{c.fee > 0 ? rupees(c.fee) : 'Ask for fees'}</b>
            <Link className="btn small ghost" to={`/contact?course=${encodeURIComponent(c.name)}`}>Enquire</Link>
          </div>
        </article>
      ))}
    </div>
  );
}
