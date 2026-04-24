import { useState, useEffect, useCallback } from "react";
import ForceGraph from "./ForceGraph.jsx";
import InsightPanel from "./InsightPanel.jsx";
import { fetchGraph } from "./api.js";

export default function App() {
  const [graphData, setGraphData] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchGraph()
      .then(setGraphData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleNodeClick = useCallback(
    (node) => setSelectedNode(node),
    []
  );

  const handleClose = useCallback(() => setSelectedNode(null), []);

  return (
    <div style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <h1 style={styles.logo}>
            <span style={styles.logoIcon}>◈</span> Congress Graph
          </h1>
          <span style={styles.tagline}>AI-Powered Legislative Explorer</span>
        </div>
        <div style={styles.legend}>
          <span style={styles.legendItem}>
            <span style={{ ...styles.dot, background: "#3b82f6" }} /> Democrat
          </span>
          <span style={styles.legendItem}>
            <span style={{ ...styles.dot, background: "#ef4444" }} /> Republican
          </span>
          <span style={styles.legendItem}>
            <span style={{ ...styles.dot, background: "#a855f7" }} /> Independent
          </span>
          <span style={styles.legendItem}>
            <span style={{ ...styles.dot, background: "#22c55e" }} /> Bill
          </span>
        </div>
      </header>

      {/* Loading / Error States */}
      {loading && (
        <div style={styles.overlay}>
          <div style={styles.spinner} />
          <p style={styles.loadingText}>
            Building congressional graph...
            <br />
            <span style={{ fontSize: 13, color: "#64748b" }}>
              Fetching legislator and bill data
            </span>
          </p>
        </div>
      )}

      {error && (
        <div style={styles.overlay}>
          <p style={styles.errorText}>
            Failed to load graph data.
            <br />
            <span style={{ fontSize: 13 }}>{error}</span>
          </p>
          <button
            style={styles.retryBtn}
            onClick={() => {
              setError(null);
              setLoading(true);
              fetchGraph()
                .then(setGraphData)
                .catch((e) => setError(e.message))
                .finally(() => setLoading(false));
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* 3D Graph */}
      {graphData && (
        <ForceGraph
          graphData={graphData}
          onNodeClick={handleNodeClick}
          selectedNodeId={selectedNode?.id}
        />
      )}

      {/* AI Insight Panel */}
      <InsightPanel
        node={selectedNode}
        graphData={graphData}
        onClose={handleClose}
      />

      {/* Hint */}
      {graphData && !selectedNode && (
        <div style={styles.hint}>Click any node to get AI-powered insights</div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

const styles = {
  container: {
    width: "100%",
    height: "100%",
    position: "relative",
    overflow: "hidden",
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "14px 24px",
    background: "linear-gradient(180deg, rgba(10,14,23,0.95) 0%, rgba(10,14,23,0) 100%)",
    zIndex: 50,
    pointerEvents: "none",
  },
  headerLeft: {
    display: "flex",
    alignItems: "baseline",
    gap: 16,
    pointerEvents: "auto",
  },
  logo: {
    fontSize: 20,
    fontWeight: 700,
    margin: 0,
    letterSpacing: "-0.02em",
  },
  logoIcon: {
    color: "#3b82f6",
    marginRight: 4,
  },
  tagline: {
    fontSize: 13,
    color: "#64748b",
    fontWeight: 400,
  },
  legend: {
    display: "flex",
    gap: 16,
    fontSize: 12,
    color: "#94a3b8",
    pointerEvents: "auto",
  },
  legendItem: {
    display: "flex",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    display: "inline-block",
  },
  overlay: {
    position: "absolute",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(10,14,23,0.9)",
    zIndex: 200,
    gap: 16,
  },
  spinner: {
    width: 40,
    height: 40,
    border: "3px solid #2a3548",
    borderTopColor: "#3b82f6",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
  },
  loadingText: {
    textAlign: "center",
    fontSize: 16,
    color: "#e2e8f0",
    lineHeight: 1.6,
  },
  errorText: {
    textAlign: "center",
    fontSize: 16,
    color: "#ef4444",
    lineHeight: 1.6,
  },
  retryBtn: {
    padding: "8px 20px",
    background: "#3b82f6",
    color: "#fff",
    border: "none",
    borderRadius: 6,
    cursor: "pointer",
    fontWeight: 600,
    fontSize: 14,
  },
  hint: {
    position: "absolute",
    bottom: 24,
    left: "50%",
    transform: "translateX(-50%)",
    background: "rgba(26,34,51,0.85)",
    border: "1px solid #2a3548",
    borderRadius: 8,
    padding: "8px 20px",
    fontSize: 13,
    color: "#94a3b8",
    zIndex: 50,
    pointerEvents: "none",
  },
};
