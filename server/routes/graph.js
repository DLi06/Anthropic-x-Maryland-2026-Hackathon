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
  const party = m.partyName || m.partyHistory?.[m.partyHistory.length - 1]?.partyName || "";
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

// Search for members/bills to add to the graph dynamically
graphRouter.get("/search", async (req, res, next) => {
  try {
    const q = (req.query.q || "").trim().toLowerCase();
    if (!q) return res.json([]);

    const results = [];

    // Check if query looks like a bill reference (e.g. "hr 1", "s 3027", "hr3076")
    const billMatch = q.match(/^(hr|s|hjres|sjres|hconres|sconres|hres|sres)\s*(\d+)$/i);
    if (billMatch) {
      const billType = billMatch[1].toLowerCase();
      const billNumber = billMatch[2];
      results.push({
        id: `118-${billType}-${billNumber}`,
        type: "bill",
        label: `${billType.toUpperCase()} ${billNumber}`,
        sublabel: "Bill (click to load)",
        _billType: billType,
        _billNumber: billNumber,
        _congress: 118,
        inGraph: false,
      });
    }

    // Search members from Congress.gov
    const { getMembers } = await import("../lib/propublica.js");
    const cacheKey = `members-all-118`;
    let allMembers = cache.get(cacheKey);
    if (!allMembers) {
      const [sens, reps] = await Promise.all([
        getMembers(118, "senate").catch(() => []),
        getMembers(118, "house").catch(() => []),
      ]);
      allMembers = [...sens, ...reps];
      cache.set(cacheKey, allMembers, 3600);
    }

    const memberMatches = allMembers
      .filter((m) => {
        const name = (m.name || "").toLowerCase();
        const state = (m.state || "").toLowerCase();
        const bioguide = (m.bioguideId || "").toLowerCase();
        return name.includes(q) || state.includes(q) || bioguide.includes(q);
      })
      .slice(0, 8);

    for (const m of memberMatches) {
      const parsed = parseMemberFromCongress(m);
      results.push({
        id: parsed.bioguideId,
        type: "legislator",
        label: parsed.name,
        sublabel: `${parsed.party === "R" ? "Republican" : parsed.party === "D" ? "Democrat" : "Independent"} — ${parsed.state} (${parsed.chamber})`,
        party: parsed.party,
        state: parsed.state,
        chamber: parsed.chamber,
        inGraph: false,
      });
    }

    res.json(results);
  } catch (err) {
    next(err);
  }
});

// Fetch a single node and its connections to add to the graph
graphRouter.get("/node/:type/:id", async (req, res, next) => {
  try {
    const { type, id } = req.params;
    const nodes = [];
    const links = [];

    if (type === "legislator") {
      const { getMember } = await import("../lib/propublica.js");
      const raw = await getMember(id);
      if (!raw) return res.status(404).json({ error: "Member not found" });

      const latestTerm = raw.terms?.[raw.terms.length - 1] || {};
      const party = raw.currentParty || raw.partyName || "";
      const partyCode = party.startsWith("R") ? "R" : party.startsWith("D") ? "D" : "I";

      nodes.push({
        id: raw.bioguideId || id,
        type: "legislator",
        name: raw.directOrderName || raw.invertedOrderName || id,
        party: partyCode,
        state: raw.state || latestTerm.stateCode || "",
        chamber: latestTerm.chamber === "Senate" ? "senate" : "house",
        val: 5,
      });

      // Fetch their sponsored bills and add as connections
      if (raw.sponsoredLegislation?.url) {
        try {
          const API_KEY = process.env.CONGRESS_GOV_API_KEY || "";
          const slRes = await fetch(`${raw.sponsoredLegislation.url}&api_key=${API_KEY}&format=json&limit=5`);
          const slData = await slRes.json();
          for (const b of (slData.sponsoredLegislation || []).slice(0, 5)) {
            const bType = (b.type || "s").toLowerCase();
            const bNum = b.number;
            const bCongress = b.congress || 118;
            const billId = `${bCongress}-${bType}-${bNum}`;
            nodes.push({
              id: billId,
              type: "bill",
              title: b.latestTitle || b.title || billId,
              bill_id: `${bType.toUpperCase()} ${bNum}`,
              summary: b.latestTitle || "",
              _billType: bType,
              _billNumber: bNum,
              _congress: bCongress,
              val: 8,
            });
            links.push({ source: id, target: billId, type: "sponsored", strength: 1.0 });
          }
        } catch { /* skip */ }
      }
    } else if (type === "bill") {
      // id format: "118-hr-3076" or query params
      const parts = id.split("-");
      const congress = parts[0] || req.query.congress || "118";
      const billType = parts[1] || req.query.billType || "s";
      const billNumber = parts.slice(2).join("-") || req.query.number;

      const { getBill, getCosponsors: getCosps } = await import("../lib/propublica.js");
      const bill = await getBill(congress, billType, billNumber);
      if (!bill) return res.status(404).json({ error: "Bill not found" });

      const billNodeId = `${congress}-${billType}-${billNumber}`;
      nodes.push({
        id: billNodeId,
        type: "bill",
        title: bill.title || billNodeId,
        bill_id: `${billType.toUpperCase()} ${billNumber}`,
        summary: bill.title || "",
        introduced_date: bill.introducedDate,
        sponsor_id: bill.sponsors?.[0]?.bioguideId,
        _billType: billType,
        _billNumber: billNumber,
        _congress: parseInt(congress),
        val: 8,
      });

      // Add sponsor link
      const sponsorId = bill.sponsors?.[0]?.bioguideId;
      if (sponsorId) {
        links.push({ source: sponsorId, target: billNodeId, type: "sponsored", strength: 1.0 });
      }

      // Add cosponsor links
      try {
        const cosps = await getCosps(congress, billType, billNumber);
        for (const co of cosps.slice(0, 10)) {
          if (co.bioguideId) {
            links.push({ source: co.bioguideId, target: billNodeId, type: "cosponsored", strength: 0.6 });
          }
        }
      } catch { /* skip */ }
    }

    res.json({ nodes, links });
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
