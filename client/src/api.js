const BASE = "/api";

export async function fetchGraph() {
  const res = await fetch(`${BASE}/graph/build`);
  if (!res.ok) throw new Error(`Graph build failed: ${res.status}`);
  return res.json();
}

export async function fetchFunding(memberId, name) {
  const params = new URLSearchParams();
  if (name) params.set("name", name);
  const res = await fetch(`${BASE}/graph/funding/${memberId}?${params}`);
  if (!res.ok) return null;
  return res.json();
}

export async function searchNodes(query) {
  if (!query || query.length < 2) return [];
  const res = await fetch(`${BASE}/graph/search?q=${encodeURIComponent(query)}`);
  if (!res.ok) return [];
  return res.json();
}

export async function fetchNode(type, id) {
  const res = await fetch(`${BASE}/graph/node/${type}/${id}`);
  if (!res.ok) return null;
  return res.json();
}

export async function streamInsight(node, neighbors, onChunk, onDone) {
  const res = await fetch(`${BASE}/ai/insight`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ node, neighbors }),
  });

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const payload = line.slice(6).trim();
      if (payload === "[DONE]") {
        onDone?.();
        return;
      }
      try {
        const parsed = JSON.parse(payload);
        if (parsed.text) onChunk(parsed.text);
        if (parsed.error) {
          onChunk(`\n[Error: ${parsed.error}]`);
          onDone?.();
          return;
        }
      } catch {
        // skip malformed chunks
      }
    }
  }
  onDone?.();
}
