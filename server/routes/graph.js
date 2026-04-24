import { Router } from "express";
import { cache } from "../lib/cache.js";
import { getMembers, getRecentBills, getCosponsors } from "../lib/propublica.js";
import { searchCandidates, getCandidateTotals } from "../lib/fec.js";

export const graphRouter = Router();

function parseBillSlug(bill) {
  // Congress.gov bills come as { type: "S", number: "1234", congress: 118 }
  const type = (bill.type || "s").toLowerCase();
  const number = bill.number;
  const congress = bill.congress || 118;
  return { type, number, congress, slug: `${congress}-${type}-${number}` };
}

function parseMemberFromCongress(m) {
  // Congress.gov member shape differs from ProPublica
  const latestTerm = m.terms?.item?.[m.terms.item.length - 1] || {};
  const party = m.partyHistory?.[m.partyHistory.length - 1]?.partyName || "";
  const partyCode = party.startsWith("R") ? "R" : party.startsWith("D") ? "D" : "I";
  const chamber = latestTerm.chamber === "Senate" ? "senate" : "house";

  return {
    bioguideId: m.bioguideId,
    name: m.name || `${m.firstName || ""} ${m.lastName || ""}`.trim(),
    firstName: m.firstName,
    lastName: m.lastName,
    party: partyCode,
    state: m.state || latestTerm.stateCode || "",
    chamber,
    district: latestTerm.district,
  };
}

graphRouter.get("/build", async (_req, res, next) => {
  try {
    const cacheKey = "graph-full";
    const hit = cache.get(cacheKey);
    if (hit) return res.json(hit);

    const [rawSenators, rawReps, senateBills, houseBills] = await Promise.all([
      getMembers(118, "senate").catch(() => []),
      getMembers(118, "house").catch(() => []),
      getRecentBills(118, "senate").catch(() => []),
      getRecentBills(118, "house").catch(() => []),
    ]);

    const senators = rawSenators.map(parseMemberFromCongress);
    const reps = rawReps.map(parseMemberFromCongress);
    const members = [...senators, ...reps].slice(0, 80);
    const bills = [...senateBills, ...houseBills].slice(0, 30);

    const nodes = [];
    const links = [];
    const memberMap = new Map();

    for (const m of members) {
      const nodeId = m.bioguideId;
      memberMap.set(nodeId, m);
      nodes.push({
        id: nodeId,
        type: "legislator",
        name: m.name,
        party: m.party,
        state: m.state,
        chamber: m.chamber,
        val: 5,
      });
    }

    for (const b of bills) {
      const { type, number, congress, slug } = parseBillSlug(b);
      const billNodeId = slug;
      const sponsorId = b.sponsors?.[0]?.bioguideId || b.latestAction?.sourceSystem?.systemCode;

      nodes.push({
        id: billNodeId,
        type: "bill",
        title: b.title || b.latestTitle || slug,
        bill_id: `${type.toUpperCase()} ${number}`,
        summary: b.title || "",
        introduced_date: b.introducedDate,
        sponsor_id: sponsorId,
        _billType: type,
        _billNumber: number,
        _congress: congress,
        val: 8,
      });

      if (sponsorId && memberMap.has(sponsorId)) {
        links.push({
          source: sponsorId,
          target: billNodeId,
          type: "sponsored",
          strength: 1.0,
        });
      }

      try {
        const cosponsors = await getCosponsors(congress, type, number);
        for (const co of cosponsors.slice(0, 10)) {
          const coId = co.bioguideId;
          if (coId && memberMap.has(coId)) {
            links.push({
              source: coId,
              target: billNodeId,
              type: "cosponsored",
              strength: 0.6,
            });
          }
        }
      } catch {
        // skip if cosponsor fetch fails
      }
    }

    // Weak links between members of the same state
    const byState = new Map();
    for (const m of members) {
      const arr = byState.get(m.state) || [];
      arr.push(m.bioguideId);
      byState.set(m.state, arr);
    }
    for (const [, ids] of byState) {
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          links.push({
            source: ids[i],
            target: ids[j],
            type: "same_state",
            strength: 0.2,
          });
        }
      }
    }

    const graph = { nodes, links };
    cache.set(cacheKey, graph, 1800);
    res.json(graph);
  } catch (err) {
    next(err);
  }
});

graphRouter.get("/funding/:memberId", async (req, res, next) => {
  try {
    const { memberId } = req.params;
    const cacheKey = `funding-${memberId}`;
    const hit = cache.get(cacheKey);
    if (hit) return res.json(hit);

    const member = cache.get(`member-${memberId}`);
    const name = member ? member.name : req.query.name;

    if (!name) return res.json({ total: 0, topDonors: [] });

    const candidates = await searchCandidates(name).catch(() => []);
    if (!candidates.length) return res.json({ total: 0, topDonors: [] });

    const totals = await getCandidateTotals(candidates[0].candidate_id).catch(() => []);
    const latest = totals[0] || {};

    const result = {
      candidateId: candidates[0].candidate_id,
      total: latest.receipts || 0,
      disbursements: latest.disbursements || 0,
      cycle: latest.cycle || 2024,
      topDonors: [],
    };

    cache.set(cacheKey, result, 1800);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
