import React, { useEffect, useState } from "react";
import { api } from "../src/client.js";
import { form, Level, split, Topics } from "../src/fields.jsx";

export default function Planner({ run }) {
  const [goals, setGoals] = useState([]);
  const [goal, setGoal] = useState(null);
  const [draft, setDraft] = useState(null);
  const [plans, setPlans] = useState([]);
  async function select(row) {
    setGoal(row);
    setDraft(null);
    setPlans([]);
    if (row) setPlans(await api("/goals/" + row._id + "/plans"));
  }
  useEffect(() => { run(async () => {
    const list = await api("/goals");
    setGoals(list);
    await select(list[0]);
  }); }, []);

  function save({ subject, deadline, hoursPerDay, topics, level }) {
    run(async () => {
      const body = { subject, deadline, hoursPerDay: Number(hoursPerDay), topics: split(topics), proficiency: level };
      const row = goal ? await api("/goals/" + goal._id, body, "PATCH") : await api("/goals", body);
      setGoals([row, ...goals.filter(g => g._id !== row._id)]);
      await select(row);
    });
  }

  return <>
    <div><section>
      <h2>Study goal</h2>
      <label>Saved goal<select value={goal?._id || ""} onChange={e => run(() => select(goals.find(g => g._id === e.target.value)))}>
        {goals.map(g => <option key={g._id} value={g._id}>{g.subject}</option>)}
        <option value="">＋ New goal</option>
      </select></label>
      <form key={goal?.updatedAt || "new"} onSubmit={form(save)}>
        <label>Subject<input required name="subject" maxLength={120} defaultValue={goal?.subject} /></label>
        <Topics value={goal?.topics} /><Level value={goal?.proficiency} />
        <div className="row">
          <label>Deadline (UTC)<input type="date" name="deadline" required defaultValue={goal?.deadline.slice(0,10)} /></label>
          <label>Hours per day<input name="hoursPerDay" type="number" min=".5" max="24" step=".1" required defaultValue={goal?.hoursPerDay} /></label>
        </div>
        <button className="outline">Save goal</button>
      </form>
    </section></div>
    <div>
      <section><h2>Plan preview</h2>
        {draft ? <>
          <small>{draft.days} days · {draft.availableHours} hours available</small>
          <label>Editable draft<textarea rows="12" maxLength={50000} value={draft.generatedPlan}
            onChange={e => setDraft({ ...draft, generatedPlan: e.target.value })} /></label>
          <button disabled={!draft.generatedPlan.trim()} onClick={() => run(async () => {
            const saved = await api("/plans/confirm", draft);
            setPlans([saved, ...plans]);
            setDraft(null);
          })}>Confirm and save</button>
        </> : <p>{goal ? "Preview uses the last saved goal. You can edit the schedule before saving." : "Save a goal to generate a plan."}</p>}
        <button className={draft ? "outline" : ""} disabled={!goal}
          onClick={() => run(async () => setDraft(await api("/plans/preview", { goalId: goal._id })))}>
          {draft ? "Regenerate" : "Preview plan"}</button>
      </section>
      <section><h2>Saved plans ({plans.length})</h2>
        {plans.length === 0 && <p>Confirmed schedules will appear here.</p>}
        {plans.map(plan => <details key={plan._id}><summary>{plan.title} · {new Date(plan.createdAt).toLocaleString()}</summary><pre>{plan.generatedPlan}</pre></details>)}
      </section>
    </div>
  </>;
}
