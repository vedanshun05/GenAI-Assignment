import React, { useEffect, useState } from "react";
import { api } from "../src/client.js";
import { form } from "../src/fields.jsx";

export default function Projects({ run }) {
  const [rubrics, setRubrics] = useState([]);
  const [rubricId, setRubric] = useState("");
  const [submissions, setSubmissions] = useState([]);
  const [selected, setSelected] = useState("");
  const [reviews, setReviews] = useState([]);
  const project = submissions.find(row => row._id === selected);
  const rubric = rubrics.find(row => row._id === project?.rubricId);
  async function select(id) {
    setSelected(id);
    setReviews([]);
    if (id) setReviews(await api("/submissions/" + id + "/reviews"));
  }
  useEffect(() => { run(async () => {
    const list = await api("/rubrics");
    setRubrics(list);
    setRubric(list[0]?._id);
    const rows = await api("/submissions");
    setSubmissions(rows);
    await select(rows[0]?._id);
  }); }, []);

  function createRubric({ title, assignmentInstructions, lines }) {
    run(async () => {
      const criteria = lines.trim().split("\n").map(line => {
        const [name, ...description] = line.split(":");
        return { name, description: description.join(":") };
      });
      const row = await api("/rubrics", { title, assignmentInstructions, criteria });
      setRubrics([...rubrics, row]);
      setRubric(row._id);
    });
  }
  function approve(review, finalFeedback) {
    run(async () => {
      const saved = await api("/reviews/" + review._id + "/approve", { finalFeedback }, "PATCH");
      setReviews(reviews.map(row => row._id === saved._id ? saved : row));
      setSubmissions(submissions.map(row => row === project ? { ...row, status: "reviewed" } : row));
    });
  }
  return <>
    <div><section>
      <h2>New submission</h2>
      <details><summary>Create rubric</summary>
        <form onSubmit={form(createRubric)}>
          <label>Rubric title<input required name="title" /></label>
          <label>Assignment instructions<textarea required name="assignmentInstructions" /></label>
          <label>Criteria, one name and description per line<textarea required rows="5" name="lines" placeholder="Validation: Check required fields" /></label>
          <button>Save rubric</button>
        </form>
      </details>
      <form onSubmit={form(data => run(async () => {
        const row = await api("/submissions", { ...data, rubricId });
        setSubmissions([...submissions, row]);
        await select(row._id);
      }))}>
        <label>Rubric<select value={rubricId} onChange={e => setRubric(e.target.value)}>
          {rubrics.map(row => <option value={row._id} key={row._id}>{row.title}</option>)}
        </select></label>
        <label>Project name<input required name="projectName" /></label>
        <label>Summary<textarea required rows="3" name="summary" /></label>
        <label>Code excerpt (optional)<textarea rows="6" name="codeExcerpt" spellCheck="false" /></label>
        <button>Save submission</button>
      </form>
    </section></div>
    <div>
      <section>
        <h2>Review queue</h2>
        <label>Submission<select value={selected} onChange={e => run(() => select(e.target.value))}>
          {submissions.map(row => <option key={row._id} value={row._id}>{row.projectName} · {row.status}</option>)}
        </select></label>
        {project && <>
          <p>{project.summary}</p><pre>{project.codeExcerpt || "No code supplied."}</pre>
          {rubric && <details><summary>{rubric.title} rubric</summary><p>{rubric.assignmentInstructions}</p>
            {rubric.criteria.map((c,i) => <p key={i}><b>{c.name}</b> · {c.description}</p>)}</details>}
          <button onClick={() => run(async () => {
            const draft = await api("/submissions/" + selected + "/reviews", {});
            setReviews([draft, ...reviews]);
          })}>Generate draft</button>
        </>}
      </section>
      {reviews.map(review => <section key={review._id}>
        <h2>{review.status === "draft" ? "Draft feedback" : "Approved feedback"}</h2>
        <details><summary>Original AI draft</summary><pre>{review.draftFeedback}</pre></details>
        {review.status === "draft" ?
          <form onSubmit={form(({ finalFeedback }) => approve(review, finalFeedback))}>
            <label>Instructor feedback<textarea name="finalFeedback" required rows="10" maxLength={50000} defaultValue={review.draftFeedback} /></label>
            <button>Approve feedback</button>
          </form> : <pre>{review.finalFeedback}</pre>}
      </section>)}
    </div>
  </>;
}
