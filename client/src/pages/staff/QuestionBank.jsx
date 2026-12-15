import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { useAuth, isApprover } from '../../context/AuthContext.jsx';
import { useCourses } from '../../components/CourseList.jsx';
import { csvToQuestions, QUESTION_TEMPLATE, downloadText } from '../../utils/csv.js';

const EMPTY = { chapter: '', text: '', options: ['', '', '', ''], correct: 0, explanation: '' };

export default function QuestionBank() {
  const { account } = useAuth();
  const approver = isApprover(account);
  const { courses } = useCourses();
  const [course, setCourse] = useState('');
  const [chapter, setChapter] = useState('');
  const [chapters, setChapters] = useState([]);
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null); // null | 'new' | id
  const [rows, setRows] = useState(null); // parsed CSV rows waiting to import
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (courses.length && !course) setCourse(courses[0]._id);
  }, [courses, course]);

  const load = () => {
    if (!course) return;
    api.get('/questions/chapters', { params: { course } }).then((r) => setChapters(r.data.chapters)).catch(() => {});
    api
      .get('/questions', { params: { course, chapter: chapter || undefined } })
      .then((r) => setList(r.data.questions))
      .catch((err) => setError(errMsg(err)));
  };
  useEffect(load, [course, chapter]); // eslint-disable-line react-hooks/exhaustive-deps

  const startEdit = (q) => {
    setMsg('');
    setError('');
    setEditing(q ? q._id : 'new');
    setForm(
      q
        ? { chapter: q.chapter, text: q.text, options: [...q.options, '', '', '', ''].slice(0, Math.max(4, q.options.length)), correct: q.correct, explanation: q.explanation || '' }
        : { ...EMPTY, chapter: chapter || '' }
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const filled = form.options.map((o) => o.trim());
    if (!form.text.trim()) return setError('Write the question.');
    if (filled.filter(Boolean).length < 2) return setError('Give at least 2 options.');
    if (!filled[form.correct]) return setError('The correct answer option is empty.');
    // keep the correct answer pointing at the right option after removing empty ones
    const options = filled.filter(Boolean);
    const correct = options.indexOf(filled[form.correct]);
    try {
      const body = { course, chapter: form.chapter, text: form.text, options, correct, explanation: form.explanation };
      if (editing === 'new') await api.post('/questions', body);
      else await api.patch(`/questions/${editing}`, body);
      setMsg(editing === 'new' ? 'Question added.' : 'Question updated.');
      if (editing === 'new') setForm({ ...EMPTY, chapter: form.chapter });
      else setEditing(null);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const remove = async (q) => {
    if (!window.confirm('Remove this question from the bank? Tests that already used it are not affected.')) return;
    try {
      await api.delete(`/questions/${q._id}`);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const readFile = (e) => {
    setError('');
    setMsg('');
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = csvToQuestions(String(reader.result));
        if (!parsed.length) throw new Error('No questions found in the file.');
        setRows(parsed);
      } catch (err) {
        setError(err.message);
        setRows(null);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const doImport = async () => {
    setError('');
    try {
      const { data } = await api.post('/questions/import', { course, rows });
      setMsg(`Imported ${data.imported} question${data.imported === 1 ? '' : 's'}.${data.errorCount ? ` ${data.errorCount} row(s) skipped.` : ''}`);
      if (data.errors.length) setError(data.errors.join('\n'));
      setRows(null);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const canEdit = (q) => approver || q.createdBy?._id === account.id;

  return (
    <section>
      <div className="row between">
        <h1>Question bank</h1>
        {!editing && <button onClick={() => startEdit(null)}>+ Add question</button>}
      </div>
      <p className="lede">MCQ questions by course and chapter. Every teacher can use them in online tests. Hindi questions work too.</p>
      {msg && <p className="okmsg">{msg}</p>}
      {error && <p className="err pre">{error}</p>}

      <div className="toolbar">
        <div className="row">
          <label className="fld inline-fld">Course
            <select value={course} onChange={(e) => { setCourse(e.target.value); setChapter(''); }}>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </label>
          <label className="fld inline-fld">Chapter
            <select value={chapter} onChange={(e) => setChapter(e.target.value)}>
              <option value="">All chapters</option>
              {chapters.map((c) => <option key={c.chapter} value={c.chapter}>{c.chapter} ({c.count})</option>)}
            </select>
          </label>
        </div>
      </div>

      {editing && (
        <form className="card form mb" onSubmit={save} noValidate>
          <h2>{editing === 'new' ? 'New question' : 'Edit question'}</h2>
          <label className="fld">Chapter
            <input list="chapter-list" value={form.chapter} onChange={(e) => setForm({ ...form, chapter: e.target.value })} placeholder="e.g. MS Word" />
            <datalist id="chapter-list">{chapters.map((c) => <option key={c.chapter} value={c.chapter} />)}</datalist>
          </label>
          <label className="fld">Question *<textarea rows={2} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></label>
          <fieldset className="checks opts">
            <legend>Options (tick the correct answer)</legend>
            {form.options.map((o, i) => (
              <label key={i} className="opt-row">
                <input type="radio" name="correct" checked={form.correct === i} onChange={() => setForm({ ...form, correct: i })} aria-label={`Option ${'ABCDEF'[i]} is correct`} />
                <b>{'ABCDEF'[i]}</b>
                <input value={o} onChange={(e) => setForm({ ...form, options: form.options.map((x, k) => (k === i ? e.target.value : x)) })} placeholder={`Option ${'ABCDEF'[i]}`} />
              </label>
            ))}
          </fieldset>
          <label className="fld">Explanation (shown in the result)<input value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} /></label>
          <div className="row">
            <button>{editing === 'new' ? 'Add question' : 'Save changes'}</button>
            <button type="button" className="ghost" onClick={() => setEditing(null)}>Close</button>
          </div>
        </form>
      )}

      <details className="card mb">
        <summary>Import questions from Excel (CSV)</summary>
        <ol className="steps">
          <li>
            <button type="button" className="ghost small" onClick={() => downloadText('question-template.csv', QUESTION_TEMPLATE)}>Download template</button> and open it in Excel.
          </li>
          <li>Fill one question per row: chapter, question, option_a … option_d, answer (A/B/C/D), explanation.</li>
          <li>In Excel: <b>File → Save As → “CSV UTF-8 (Comma delimited)”</b> (keeps Hindi text correct).</li>
          <li>Choose the course above, then pick the file: <input type="file" accept=".csv,text/csv" onChange={readFile} aria-label="CSV file" /></li>
        </ol>
        {rows && (
          <div className="card alert-card">
            <p><b>{rows.length}</b> questions found for <b>{courses.find((c) => c._id === course)?.name}</b>. First one: “{rows[0].question}”</p>
            <div className="row">
              <button onClick={doImport}>Import {rows.length} questions</button>
              <button className="ghost" onClick={() => setRows(null)}>Cancel</button>
            </div>
          </div>
        )}
      </details>

      <p className="note">{list.length} question{list.length === 1 ? '' : 's'}</p>
      {list.map((q, n) => (
        <article className="card q-card" key={q._id}>
          <div className="row between">
            <span className="tag">{q.chapter}</span>
            {canEdit(q) && (
              <div className="row">
                <button className="ghost small" onClick={() => startEdit(q)}>Edit</button>
                <button className="ghost small" onClick={() => remove(q)}>Remove</button>
              </div>
            )}
          </div>
          <p className="q-text"><b>{n + 1}.</b> {q.text}</p>
          <ol className="q-opts" type="A">
            {q.options.map((o, i) => <li key={i} className={i === q.correct ? 'right' : ''}>{o}{i === q.correct ? ' ✓' : ''}</li>)}
          </ol>
          {q.explanation && <p className="note">💡 {q.explanation}</p>}
        </article>
      ))}
    </section>
  );
}
