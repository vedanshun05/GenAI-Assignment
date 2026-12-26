export const fixture = {
  calls: [],
  async invoke(messages) {
    const [system, user] = messages;
    const data = JSON.parse(user.content);
    this.calls.push({ system: system.content, data });
    if (this.fail) throw new Error("Simulated outage");
    if (this.empty) return { text: "  " };
    if (data.subject) return { text: Array.from({ length: data.days }, (_, i) =>
      "Day " + (i + 1) + " · " + data.topics[i % data.topics.length] + " · 60 min practice and 30 min revision").join("\n") };
    if (data.questionCount) return { text: Array.from({ length: data.questionCount }, (_, i) =>
      (i + 1) + ". Explain " + data.topics[i % data.topics.length] + " at " + data.experienceLevel + " level.").join("\n") };
    if (data.question) return { text: "Explain how the closure retains its lexical scope. Show a counter example." };
    return { text: data.codeExcerpt ? "Validation checks the title. Add a test for blank input." : "Missing evidence. Supply the route code." };
  }
};
