import { Router } from "express";
import { cached } from "../lib/cache.js";
import { getMembers, getMember, getRecentBills, getBill, getCosponsors } from "../lib/propublica.js";

export const congressRouter = Router();

congressRouter.get(
  "/members/:congress/:chamber",
  cached(
    (req) => `members-${req.params.congress}-${req.params.chamber}`,
    (req) => getMembers(req.params.congress, req.params.chamber)
  )
);

congressRouter.get(
  "/member/:id",
  cached(
    (req) => `member-${req.params.id}`,
    (req) => getMember(req.params.id)
  )
);

congressRouter.get(
  "/bills/:congress/:chamber",
  cached(
    (req) => `bills-${req.params.congress}-${req.params.chamber}`,
    (req) => getRecentBills(req.params.congress, req.params.chamber)
  )
);

congressRouter.get(
  "/bill/:congress/:type/:number",
  cached(
    (req) => `bill-${req.params.congress}-${req.params.type}-${req.params.number}`,
    (req) => getBill(req.params.congress, req.params.type, req.params.number)
  )
);

congressRouter.get(
  "/bill/:congress/:type/:number/cosponsors",
  cached(
    (req) => `cosponsors-${req.params.congress}-${req.params.type}-${req.params.number}`,
    (req) => getCosponsors(req.params.congress, req.params.type, req.params.number)
  )
);
