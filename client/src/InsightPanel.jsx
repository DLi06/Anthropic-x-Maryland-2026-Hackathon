import { useState, useEffect, useRef } from "react";
import { streamInsight, fetchFunding } from "./api.js";

const PARTY_LABELS = { R: "Republican", D: "Democrat", ID: "Independent", I: "Independent" };

export default function InsightPanel({ node, graphData, onClose }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [funding, setFunding] = useState(null);
  const textRef = useRef(null);

  useEffect(() => {
    if (!node || !graphData) return;

    setText("");
    setLoading(true);
    setFunding(null);

    const neighbors = graphData.links
      .filter((l) => {
        const src = typeof l.source === "object" ? l.source.id : l.source;
        const tgt = typeof l.target === "object" ? l.target.id : l.target;
        return src === node.id || tgt === node.id;
      })
      .map((l) => {
        const src = typeof l.source === "object" ? l.source.id : l.source;
        const tgt = typeof l.target === "object" ? l.target.id : l.target;
        const neighborId = src === node.id ? tgt : src;
        return graphData.nodes.find((n) => n.id === neighborId);
      })
      .filter(Boolean);

    const enrichedNode = { ...node, funding: null };

    if (node.type === "legislator") {
      fetchFunding(node.id, node.name).then((f) => {
        setFunding(f);
        enrichedNode.funding = f;
        startStream(enrichedNode, neighbors);
      }).catch(() => startStream(enrichedNode, neighbors));
    } else {
      startStream(enrichedNode, neighbors);
    }

    function startStream(n, nbrs) {
      streamInsight(
        n,
        nbrs,
        (chunk) => setText((prev) => prev + chunk),
        () => setLoading(false)
      );
    }
  }, [node, graphData]);

  useEffect(() => {
    if (textRef.current) {
      textRef.current.scrollTop = textRef.current.scrollHeight;
    }
  }, [text]);

  if (!node) return null;

  const isBill = node.type === "bill";

  return (
    <div style={styles.panel}>
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={styles.badge(isBill ? "#22c55e" : undefined, node.party)}>
            {isBill ? "BILL" : node.party}
          </span>
          <h2 style={styles.title}>{isBill ? node.title : node.name}</h2>
        </div>
        <button onClick={onClose} style={styles.closeBtn}>×</button>
      </div>

      <div style={styles.meta}>
        {isBill ? (
          <>
            <span>{node.bill_id}</span>
            {node.introduced_date && <span>Introduced {node.introduced_date}</span>}
          </>
        ) : (
          <>
            <span>{PARTY_LABELS[node.party] || node.party}</span>
            <span>{node.state}</span>
            <span>{node.chamber}</span>
          </>
        )}
      </div>

      {funding && funding.total > 0 && (
        <div style={styles.fundingBox}>
          <div style={styles.fundingLabel}>Campaign Finance</div>
          <div style={styles.fundingRow}>
            <span>Total Raised</span>
            <strong>${funding.total.toLocaleString()}</strong>
          </div>
          {funding.disbursements > 0 && (
            <div style={styles.fundingRow}>
              <span>Disbursements</span>
              <span>${funding.disbursements.toLocaleString()}</span>
            </div>
          )}
        </div>
      )}

      <div style={styles.divider} />

      <div style={styles.aiHeader}>
        <div style={styles.aiDot(loading)} />
        <span style={styles.aiLabel}>
          {loading ? "ChatGPT is analyzing..." : "AI Insight"}
        </span>
      </div>

      <div ref={textRef} style={styles.textArea}>
        {text || (loading ? "Thinking..." : "")}
      </div>
    </div>
  );
}

const styles = {
  panel: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 400,
    maxHeight: "calc(100vh - 32px)",
    background: "#ffffff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    padding: 20,
    display: "flex",
    flexDirection: "column",
    gap: 12,
    zIndex: 100,
    boxShadow: "0 12px 40px rgba(0,0,0,0.08)",
    overflow: "hidden",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  headerLeft: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  badge: (bgOverride, party) => ({
    display: "inline-block",
    padding: "2px 8px",
    borderRadius: 4,
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: "0.05em",
    color: "#fff",
    background:
      bgOverride ||
      (party === "R" ? "#ef4444" : party === "D" ? "#3b82f6" : "#a855f7"),
    alignSelf: "flex-start",
  }),
  title: {
    fontSize: 16,
    fontWeight: 600,
    lineHeight: 1.3,
    margin: 0,
    wordBreak: "break-word",
    color: "#1a1a1a",
  },
  closeBtn: {
    background: "none",
    border: "none",
    color: "#9ca3af",
    fontSize: 22,
    cursor: "pointer",
    padding: "0 4px",
    lineHeight: 1,
    flexShrink: 0,
  },
  meta: {
    display: "flex",
    gap: 12,
    fontSize: 13,
    color: "#6b7280",
  },
  fundingBox: {
    background: "#f9fafb",
    borderRadius: 8,
    padding: 12,
    display: "flex",
    flexDirection: "column",
    gap: 6,
    border: "1px solid #f0f0f0",
  },
  fundingLabel: {
    fontSize: 11,
    fontWeight: 600,
    color: "#6b7280",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  fundingRow: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 13,
    color: "#1a1a1a",
  },
  divider: {
    height: 1,
    background: "#e5e5e5",
  },
  aiHeader: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  aiDot: (loading) => ({
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: loading ? "#ca8a04" : "#16a34a",
    animation: loading ? "pulse 1.5s infinite" : "none",
  }),
  aiLabel: {
    fontSize: 12,
    fontWeight: 600,
    color: "#6b7280",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  textArea: {
    fontSize: 14,
    lineHeight: 1.65,
    color: "#374151",
    flex: 1,
    overflowY: "auto",
    whiteSpace: "pre-wrap",
    maxHeight: 320,
  },
};
