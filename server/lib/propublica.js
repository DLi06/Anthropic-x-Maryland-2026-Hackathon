const BASE = "https://api.congress.gov/v3";
const API_KEY = process.env.CONGRESS_GOV_API_KEY || "";

async function cgFetch(path, params = {}) {
  const url = new URL(`${BASE}${path}`);
  url.searchParams.set("api_key", API_KEY);
  url.searchParams.set("format", "json");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Congress.gov ${res.status}: ${res.statusText}`);
  return res.json();
}

export async function getMembers(congress = 118, chamber = "senate") {
  // Congress.gov returns all members for a congress; we filter by chamber client-side
  const data = await cgFetch(`/member/congress/${congress}`, { limit: "250", currentMember: "true" });
  const members = data.members ?? [];
  if (chamber === "senate") {
    return members.filter((m) => m.terms?.item?.some((t) => t.chamber === "Senate"));
  }
  if (chamber === "house") {
    return members.filter((m) => m.terms?.item?.some((t) => t.chamber === "House of Representatives"));
  }
  return members;
}

export async function getMember(bioguideId) {
  const data = await cgFetch(`/member/${bioguideId}`);
  return data.member ?? null;
}

export async function getRecentBills(congress = 118, chamber = "senate", type = "introduced") {
  // Map chamber to bill types: Senate -> s, House -> hr
  const billType = chamber === "senate" ? "s" : "hr";
  const data = await cgFetch(`/bill/${congress}/${billType}`, {
    limit: "20",
    sort: "updateDate+desc",
  });
  return data.bills ?? [];
}

export async function getBill(congress, billType, billNumber) {
  const data = await cgFetch(`/bill/${congress}/${billType}/${billNumber}`);
  return data.bill ?? null;
}

export async function getCosponsors(congress, billType, billNumber) {
  const data = await cgFetch(`/bill/${congress}/${billType}/${billNumber}/cosponsors`);
  return data.cosponsors ?? [];
}
