import { Link } from 'react-router-dom';
import CourseList from '../../components/CourseList.jsx';
import { SITE } from '../../config/site.js';

const FEATURES = [
  ['Practical classes', 'Every class follows concept → practice in class → practice at home, so beginners really learn.'],
  ['Weekly test every Saturday', 'Regular tests show each student where they stand and what to revise.'],
  ['4 computer labs', 'Every student practises on a computer in every class.'],
  ['English & Hindi typing', 'Live speed and accuracy, Remington GAIL / Mangal practice for CPCT.'],
  ['Student portal', 'Students log in with their Student ID to practise typing and see their progress.'],
  ['Free demo class', 'Visit, sit in a class and decide before you join.'],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <p className="hero-place">{SITE.name} · {SITE.city}</p>
            <h1>Learn computers the practical way</h1>
            <p className="hero-text">
              BCC, CPCT, DCA, PGDCA, Tally with GST, Web Development and English & Hindi typing, taught step by step for beginners.
            </p>
            <div className="row">
              <Link className="btn big" to="/contact?type=demo">Book a free demo class</Link>
              <Link className="btn big ghost" to="/typing-test">Try a free typing test</Link>
            </div>
          </div>
          <div className="hero-keys" aria-hidden="true">
            {['A', 'C', 'M', 'E'].map((k, i) => (
              <span key={k} className={`hk-cap ${i === 1 ? 'lit' : ''}`}>{k}</span>
            ))}
            <span className="hk-space">space</span>
          </div>
        </div>
      </section>

      <section className="wrap pad-y">
        <h2 className="section-title">Why students choose ACME</h2>
        <div className="grid">
          {FEATURES.map(([t, d]) => (
            <div className="card feature" key={t}>
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="band">
        <div className="wrap pad-y">
          <div className="row between">
            <h2 className="section-title">Our courses</h2>
            <Link to="/courses">See all courses →</Link>
          </div>
          <CourseList limit={6} />
        </div>
      </section>

      <section className="wrap pad-y cta">
        <h2>Not sure which course is right for you?</h2>
        <p>Tell us what you want to do, a job, an exam or your own work, and we'll suggest the right course.</p>
        <Link className="btn big" to="/contact">Send an enquiry</Link>
      </section>
    </>
  );
}
