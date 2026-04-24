import { Router } from "express";
import { cached } from "../lib/cache.js";
import { getCandidateTotals, searchCandidates, getCommitteeByCandidate, getTopDonors } from "../lib/fec.js";

export const financeRouter = Router();

financeRouter.get(
  "/candidate/search",
  cached(
    (req) => `fec-search-${req.query.name}`,
    (req) => searchCandidates(req.query.name)
  )
);

financeRouter.get(
  "/candidate/:id/totals",
  cached(
    (req) => `fec-totals-${req.params.id}`,
    (req) => getCandidateTotals(req.params.id)
  )
);

financeRouter.get(
  "/candidate/:id/committees",
  cached(
    (req) => `fec-committees-${req.params.id}`,
    (req) => getCommitteeByCandidate(req.params.id)
  )
);

financeRouter.get(
  "/committee/:id/donors",
  cached(
    (req) => `fec-donors-${req.params.id}-${req.query.cycle || 2024}`,
    (req) => getTopDonors(req.params.id, req.query.cycle)
  )
);
