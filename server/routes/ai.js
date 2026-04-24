import { Router } from "express";
import OpenAI from "openai";

export const aiRouter = Router();

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

aiRouter.post("/insight", async (req, res) => {
  const { node, neighbors } = req.body;

  if (!node) return res.status(400).json({ error: "node data required" });

  const neighborSummary = (neighbors || [])
    .map((n) => {
      if (n.type === "legislator") return `${n.name} (${n.party}-${n.state})`;
      if (n.type === "bill") return `${n.title} [${n.bill_id}]`;
      return n.name || n.id;
    })
    .join("\n  - ");

  const fundingSummary = node.funding
    ? `Total raised: $${(node.funding.total || 0).toLocaleString()}. Top sources: ${(node.funding.topDonors || []).map((d) => `${d.name}: $${d.amount.toLocaleString()}`).join(", ")}`
    : "No funding data available.";

  const prompt = `You are a nonpartisan political analyst explaining a node in a congressional relationship graph to an informed citizen. Be concise (under 150 words).

NODE:
- Type: ${node.type}
- Name: ${node.name || node.title}
- Party: ${node.party || "N/A"}
- State: ${node.state || "N/A"}
${node.type === "bill" ? `- Bill ID: ${node.bill_id}\n- Summary: ${node.summary || "N/A"}` : ""}

CONNECTED NODES:
  - ${neighborSummary || "None"}

FUNDING:
${fundingSummary}

Explain:
1. Who/what this is and why it matters.
2. What the connections in this neighborhood reveal (co-sponsorship clusters, cross-party alliances, etc.).
3. Call out any UNUSUAL funding patterns or co-sponsorship clusters visible in this node's neighborhood. Be specific.`;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const stream = await client.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 300,
      stream: true,
      messages: [{ role: "user", content: prompt }],
    });

    for await (const chunk of stream) {
      const text = chunk.choices?.[0]?.delta?.content;
      if (text) {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    console.error("OpenAI streaming error:", err);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
});
