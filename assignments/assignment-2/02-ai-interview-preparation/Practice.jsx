import React, { useEffect, useState } from "react";
import { api } from "../src/client.js";
import { form, Level, split, Topics } from "../src/fields.jsx";

export default function Practice({ run }) {
  const [profiles, setProfiles] = useState([]);
  const [profileId, setProfile] = useState("");
  const [sets, setSets] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [question, setQuestion] = useState("");
  async function select(id) {
    setQuestion("");
    setProfile(id);
    setSets([]);
    setReviews([]);
    if (!id) return;
    setSets(await api("/profiles/" + id + "/sets"));
    setReviews(await api("/profiles/" + id + "/reviews"));
  }
  useEffect(() => { run(async () => {
    const list = await api("/profiles");
    setProfiles(list);
    await select(list[0]?._id);
  }); }, []);

  return <>
    <div><section>
      <h2>Candidate profile</h2>
      <label>Profile<select value={profileId} onChange={e => run(() => select(e.target.value))}>
        {profiles.map(p => <option key={p._id} value={p._id}>{p.role} · {p.experienceLevel}</option>)}
      </select></label>
      <p>{profiles.find(p => p._id === profileId)?.topics.join(" · ")}</p>
      <details><summary>Create profile</summary>
        <form onSubmit={form(data => run(async () => {
          const profile = await api("/profiles", { role: data.role, topics: split(data.topics), experienceLevel: data.level });
          setProfiles([...profiles, profile]);
          await select(profile._id);
        }))}>
          <label>Role<input required name="role" /></label><Topics /><Level /><button>Save profile</button>
        </form>
      </details>
    </section>
    <section><h2>Question sets</h2>
      <form onSubmit={form(data => run(async () => {
        const set = await api("/practice/generate", { profileId, questionCount: Number(data.count) });
        setSets([set, ...sets]);
      }))}>
        <label>Question count<input type="number" name="count" min="1" max="10" required defaultValue="5" /></label>
        <button disabled={!profileId}>Generate questions</button>
      </form>
      {sets.map((set, i) => <details key={set._id} open={i === 0}>
        <summary>{new Date(set.createdAt).toLocaleString()}</summary>
        {set.questionsText.split("\n").filter(line => line.trim()).map((line, j) =>
          <button key={j} className="question" onClick={() => setQuestion(line)}>{line}</button>)}
      </details>)}
    </section></div>
    <div>
      <section><h2>Practise an answer</h2>
        <form key={profileId} onSubmit={form(({ answer }) => run(async () => {
          const review = await api("/practice/review", { profileId, question, answer });
          setReviews([review, ...reviews]);
        }))}>
          <label>Question<textarea required rows="3" value={question} onChange={e => setQuestion(e.target.value)} placeholder="Pick a generated question or enter your own." /></label>
          <label>Your answer<textarea required rows="6" name="answer" /></label>
          <button disabled={!profileId}>Review answer</button>
        </form>
      </section>
      <section><h2>Feedback history</h2>
        {!reviews.length && <p>No answers reviewed for this profile yet.</p>}
        {reviews.map((r,i) => <details key={r._id} open={i === 0}>
          <summary>{r.question}</summary><p>{r.answer}</p><pre>{r.feedback}</pre>
        </details>)}
      </section>
    </div>
  </>;
}
