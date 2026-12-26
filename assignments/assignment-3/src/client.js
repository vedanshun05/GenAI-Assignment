export async function api(path, data, method = data ? "POST" : "GET") {
  const res = await fetch("/api" + path, {
    method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
  if (res.status === 204) return;
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "Request failed.");
  return body;
}
