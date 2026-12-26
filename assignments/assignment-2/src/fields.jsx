import React from "react";
export const split = value => value.split(",").map(item => item.trim());
export function Topics({ value }) {
  return <label>Topics, separated by commas<input name="topics" required defaultValue={value?.join(", ")} placeholder="JavaScript, React" /></label>;
}
export function Level({ value }) {
  return <label>Level<select name="level" defaultValue={value}>
    {["Beginner", "Intermediate", "Advanced"].map(level => <option key={level}>{level}</option>)}
  </select></label>;
}
export function form(action) {
  return e => {
    e.preventDefault();
    action(Object.fromEntries(new FormData(e.currentTarget)));
  };
}
