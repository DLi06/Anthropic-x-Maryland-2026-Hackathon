# Congress Graph — AI-Powered Legislative Explorer

A 3D force-directed graph that visualizes relationships between US legislators, bills, and campaign finance data. Click any node to get AI-powered analysis from ChatGPT highlighting unusual funding patterns and co-sponsorship clusters.

Built for the Anthropic x Maryland 2026 Hackathon.

## Architecture

```
client/          React + Vite + 3d-force-graph (Three.js)
server/          Node/Express API proxy + ChatGPT streaming
```

**Data Sources:**
- [Congress.gov API](https://api.congress.gov/) — legislators, bills, cosponsors, votes
- [FEC API](https://api.open.fec.gov/developers/) — campaign finance, donor data
- [OpenAI API](https://platform.openai.com/) — AI-powered insight generation (GPT-4o-mini)

## Quick Start

### 1. Get API Keys

- **Congress.gov**: Sign up at https://api.congress.gov/ to get a free key
- **FEC**: Get one at https://api.open.fec.gov/developers/ (or use `DEMO_KEY` for testing)
- **OpenAI**: Get one at https://platform.openai.com/api-keys

### 2. Set Up Server

```bash
cd server
cp .env.example .env     # then fill in your API keys
npm install
npm run dev
```

### 3. Set Up Client

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173 — the graph loads automatically.

## How It Works

1. **Graph Build**: The server pulls legislators and recent bills from Congress.gov, then fetches co-sponsor data to build a `{ nodes, links }` graph structure.
2. **3D Visualization**: `3d-force-graph` (Three.js) renders the graph with physics simulation. Nodes cluster naturally by co-sponsorship relationships.
3. **Node Click → AI Insight**: Clicking a node fetches funding data from FEC, then streams a prompt to ChatGPT with the node's metadata and its graph neighborhood. ChatGPT returns a concise analysis calling out unusual patterns.
4. **Caching**: All API responses are cached for 15 minutes to stay within rate limits.

## Color Legend

| Color | Meaning |
|-------|---------|
| 🔵 Blue | Democrat |
| 🔴 Red | Republican |
| 🟣 Purple | Independent |
| 🟢 Green | Bill |
| 🟡 Yellow | Selected node / Sponsor link |
