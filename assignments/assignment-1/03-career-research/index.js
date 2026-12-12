import { z } from "zod";
import { invokeAgent, makeAgent } from "../src/agents.js";
import { endpoint, text } from "../src/http.js";
import { citeSearch } from "../src/search.js";

const body = z.object({
  targetRole: text(120),
  currentSkills: z.array(text(100)).max(50),
  experienceLevel: text(80),
  location: text(120)
});

const instructions = `
Research current role requirements as of the supplied research date before
writing market claims. Search for recent roles matching the requested role,
seniority and location. Use a second,
more targeted query if results are weak. Prioritize employer postings or job
descriptions relevant to the profile. Mention evidence gaps when sources are
sparse, stale, or from a different location. Never fabricate statistics,
vacancies, dates, or links, and never present a few sources as the whole market.

Structure the final answer under Market evidence, Existing strengths, Priority
gaps, Four-week roadmap (one objective and measurable task per week), and Project
recommendations. Calibrate the roadmap to the skills provided, including
beginners with no current skills. Distinguish recommendations from observations.
Refer to sources by title in the prose. The server adds retrieved links.
`;

export function careerAnalyze({ chatModel, searchTool }) {
  const agent = makeAgent({ model: chatModel, tools: [searchTool], instructions });
  return endpoint(body, async (profile, signal) => {
    const researchDate = new Date().toISOString().slice(0, 10);
    const result = await invokeAgent(agent, JSON.stringify({ researchDate, profile }), signal);
    return citeSearch(result, { required: true });
  });
}
