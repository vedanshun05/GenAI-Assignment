const universityInformation = {
  attendance: "Students must maintain a minimum attendance of 75%.",
  examination: "End-term examinations begin on December 15.",
  fees: "The semester fee payment deadline is December 5.",
  library: "The library is open from 8 AM to 10 PM.",
  assignments: "Late submissions carry a penalty of 10% per day.",
  scholarship: "Students with a CGPA above 9 are eligible to apply for a merit scholarship."
};

export function lookupPolicy(topic) {
  const normalized = topic.trim().toLowerCase();
  if (!Object.hasOwn(universityInformation, normalized)) return { status: "not_found" };
  return { status: "ok", topic: normalized, information: universityInformation[normalized] };
}
