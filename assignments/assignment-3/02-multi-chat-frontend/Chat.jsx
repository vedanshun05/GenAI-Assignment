import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { api } from "../src/client.js";
import "./chat.css";

function newChat() {
  return { id: crypto.randomUUID(), title: "New conversation", messages: [] };
}

function Chat() {
  const [chats, setChats] = useState(() => [newChat()]);
  const [active, setActive] = useState(chats[0].id);
  const [persistent, setPersistent] = useState(false);
  const [pending, setPending] = useState("Loading chats…");
  const [error, setError] = useState("");
  const [prompt, setPrompt] = useState("");
  const transcript = useRef(null);
  const current = chats.find(chat => chat.id === active);

  async function run(label, work) {
    setPending(label);
    setError("");
    try { await work(); }
    catch (e) { setError(e.message); }
    finally { setPending(""); }
  }
  useEffect(() => {
    run("Loading chats…", async () => {
      const mode = await api("/mode");
      setPersistent(mode.persistent);
      if (!mode.persistent) return;
      const list = await api("/conversations");
      if (list.length) {
        const first = list[0];
        const result = await api("/conversations/" + first.id + "/messages");
        first.messages = result.messages;
        setChats(list);
        setActive(first.id);
      }
    });
  }, []);
  useEffect(() => {
    transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [current]);

  function start() {
    const chat = newChat();
    setChats([chat, ...chats]);
    setActive(chat.id);
    setPrompt("");
    setError("");
  }

  function select(chat) {
    run("Opening chat…", async () => {
      if (!chat.messages) {
        const { messages } = await api("/conversations/" + chat.id + "/messages");
        setChats(chats.map(row => row.id === chat.id ? { ...row, messages } : row));
      }
      setActive(chat.id);
      setPrompt("");
    });
  }

  function send(event) {
    event.preventDefault();
    const question = prompt.trim();
    if (!question || pending) return;
    const origin = current.id;
    run("Tutor is thinking…", async () => {
      const result = await api("/tutor/chat", { conversationId: origin, prompt: question });
      if (result.conversationId !== origin || !result.response?.trim()) throw new Error("Invalid reply.");
      const updated = {
        id: origin,
        title: current.messages.length ? current.title : question.slice(0, 100),
        messages: [...current.messages, { role: "user", content: question },
          { role: "assistant", content: result.response }]
      };
      setChats(previous => [updated, ...previous.filter(chat => chat.id !== origin)]);
      setPrompt("");
    });
  }

  function clear() {
    run("Clearing chat…", async () => {
      await api("/tutor/conversations/" + active, undefined, "DELETE");
      setChats(chats.map(row => row.id === active ? { ...row, title: "New conversation", messages: [] } : row));
      setPrompt("");
    });
  }

  return <main>
    <aside>
      <h1><span>&lt;/&gt;</span> Code tutor</h1>
      <button className="primary" onClick={start} disabled={!!pending}>＋ New chat</button>
      <h2>Conversations</h2>
      <nav>{chats.map(chat => <button key={chat.id} disabled={!!pending}
        aria-current={active === chat.id} onClick={() => select(chat)}>{chat.title}</button>)}</nav>
      <small>{persistent ? "Saved in local MongoDB" : "Session only · Refresh resets this list"}</small>
    </aside>
    <section>
      <header><strong>{current.title}</strong>
        <button onClick={clear} disabled={!!pending || !current.messages.length}>Clear chat</button>
      </header>
      <div ref={transcript} className="thread" role="log">
        {!current.messages.length && <div className="welcome">
          <div className="symbol">{"{ }"}</div>
          <h2>What are you working on?</h2>
          <p>Ask about a concept or share a small code example.</p>
          {["Explain closures in JavaScript", "When should I use a React hook?"].map(q =>
            <button key={q} disabled={!!pending} onClick={() => setPrompt(q)}>{q} ↗</button>)}
        </div>}
        {current.messages.map((m, i) => <article key={i} className={m.role}>
          <b>{m.role === "user" ? "You" : "Tutor"}</b><div>{m.content}</div>
        </article>)}
      </div>
      <footer>
        {error && <p role="alert">{error}</p>}
        {pending && <p role="status">{pending}</p>}
        <form onSubmit={send}>
          <textarea aria-label="Question" placeholder="Ask your tutor…" rows="2" maxLength={10000}
            value={prompt} disabled={!!pending} onChange={e => setPrompt(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e); }} />
          <button className="primary" disabled={!!pending || !prompt.trim()}>Send ↑</button>
        </form>
        <small>Use synthetic examples only. Shift + Enter adds a new line.</small>
      </footer>
    </section>
  </main>;
}
createRoot(document.getElementById("root")).render(<Chat />);
