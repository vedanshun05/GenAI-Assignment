import { z } from "zod";
import { HttpError } from "./llm.js";

export const id = z.string().regex(/^[a-f\d]{24}$/i);
export const text = (limit = 120) => z.string().trim().min(1).max(limit);
export const level = z.enum(["Beginner", "Intermediate", "Advanced"]);
export const topics = z.array(text()).min(1).max(30);

export function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    const field = result.error.issues[0].path.join(".") || "request";
    throw new HttpError(400, "Invalid " + field + ".");
  }
  return result.data;
}

export async function lookup(Model, key) {
  const row = await Model.findById(parse(id, key)).lean();
  if (!row) throw new HttpError(404, Model.modelName + " not found.");
  return row;
}
