import { z } from "zod";
import { invokeAgent, loggedTool, makeAgent, requireToolResult } from "../src/agents.js";
import { chatBody, endpoint, text } from "../src/http.js";
import { lookupPolicy } from "./policies.js";

const instructions = `
You answer questions for a fictional university. Call get_university_information
for every topic in the question before answering. Map paraphrases to the policy
topics described in the tool; use a distinct call per topic. If a question is
outside the list, look up the requested topic so you can report whether data is
available. Base every university fact on the tool. An unanswered part should be
explicitly marked unavailable. Never assume a year, an unstated consequence, a
guarantee, or an exception. You may explain whether a supplied time or number
falls inside a stated limit.
`;

export function helpdeskChat({ chatModel, log }) {
  const lookup = loggedTool({
    name: "get_university_information",
    description: "Find one policy topic. Known topics: attendance, examination, fees, library, assignments, scholarship.",
    schema: z.object({ topic: text(80) }),
    run: ({ topic }) => lookupPolicy(topic),
    log
  });
  const agent = makeAgent({ model: chatModel, tools: [lookup], instructions });

  return endpoint(chatBody, async ({ prompt }, signal) => {
    const { answer, toolMessages } = await invokeAgent(agent, prompt, signal);
    requireToolResult(toolMessages);
    return answer;
  });
}
