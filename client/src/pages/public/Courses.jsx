import CourseList from '../../components/CourseList.jsx';

export default function Courses() {
  return (
    <section className="wrap pad-y">
      <h1>Courses</h1>
      <p className="lede">All courses include practical lab classes and a weekly test every Saturday.</p>
      <CourseList />
    </section>
  );
}
