import "dotenv/config";
import express from "express";
import cors from "cors";
import { congressRouter } from "./routes/congress.js";
import { financeRouter } from "./routes/finance.js";
import { aiRouter } from "./routes/ai.js";
import { graphRouter } from "./routes/graph.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json());

app.use("/api/congress", congressRouter);
app.use("/api/finance", financeRouter);
app.use("/api/ai", aiRouter);
app.use("/api/graph", graphRouter);

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
