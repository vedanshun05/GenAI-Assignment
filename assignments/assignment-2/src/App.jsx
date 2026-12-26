import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import Planner from "../01-personalized-study-plan/Planner.jsx";
import Practice from "../02-ai-interview-preparation/Practice.jsx";
import Projects from "../03-ai-project-reviewer/Projects.jsx";
import "./style.css";

const pages = [
  ["Study plans", Planner, "Build a daily schedule, edit the draft and save it when it fits."],
  ["Interview practice", Practice, "Practise for a role and revisit feedback on your answers."],
  ["Project reviews", Projects, "Compare submissions with a rubric and approve feedback."]
];

function App() {
  const [tab, setTab] = useState(0);
  const [title, Page, description] = pages[tab];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(work) {
    setBusy(true);
    setError("");
    try { await work(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <>
    <header><nav><strong><i>✦</i> StudyPilot</strong>
      {pages.map(([label], index) => <button key={label} aria-current={tab === index}
        disabled={busy} onClick={() => { setTab(index); setError(""); }}>{label}</button>)}
    </nav></header>
    <main>
      <small>WORKSPACE &nbsp; / &nbsp; 0{tab + 1}</small>
      <h1>{title}</h1><p>{description}</p>
      {error && <p role="alert">{error}</p>}
      {busy && <span role="status">Working…</span>}
      <fieldset disabled={busy}><Page run={run} /></fieldset>
      <footer>Local classroom workspace · Use synthetic data only</footer>
    </main>
  </>;
}
createRoot(document.getElementById("root")).render(<App />);
