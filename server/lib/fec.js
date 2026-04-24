const BASE = "https://api.open.fec.gov/v1";
const API_KEY = process.env.FEC_API_KEY || "DEMO_KEY";

async function fecFetch(path, params = {}) {
  const url = new URL(`${BASE}${path}`);
  url.searchParams.set("api_key", API_KEY);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const res = await fetch(url);
  if (!res.ok) throw new Error(`FEC ${res.status}: ${res.statusText}`);
  return res.json();
}

export async function getCandidateTotals(candidateId) {
  const data = await fecFetch(`/candidate/${candidateId}/totals`);
  return data.results ?? [];
}

export async function searchCandidates(name) {
  const data = await fecFetch("/candidates/search", {
    name,
    sort: "-election_year",
    per_page: "5",
  });
  return data.results ?? [];
}

export async function getCommitteeByCandidate(candidateId) {
  const data = await fecFetch(`/candidate/${candidateId}/committees`);
  return data.results ?? [];
}

export async function getTopDonors(committeeId, cycle = 2024) {
  const data = await fecFetch(`/schedules/schedule_a/by_contributor`, {
    committee_id: committeeId,
    cycle: String(cycle),
    sort: "-total",
    per_page: "10",
  });
  return data.results ?? [];
}
