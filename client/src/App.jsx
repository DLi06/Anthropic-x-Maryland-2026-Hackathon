import { useState, useEffect, useCallback, useRef } from "react";
import ForceGraph from "./ForceGraph.jsx";
import InsightPanel from "./InsightPanel.jsx";
import SearchBar from "./SearchBar.jsx";
import { fetchGraph, fetchNode } from "./api.js";

export default function App() {
  const [graphData, setGraphData] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const fgRef = useRef(null);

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

  // Search selected an existing node — fly to it and open insight panel
  const handleSearchSelect = useCallback(
    (item) => {
      const node = graphData?.nodes.find((n) => n.id === item.id);
      if (node) {
        setSelectedNode(node);
        setTimeout(() => fgRef.current?.flyToNode(node.id), 50);
      }
    },
    [graphData]
  );

  // Search wants to add a new node not yet in the graph
  const handleAddNode = useCallback(
    async (item) => {
      if (!graphData) return;

      const existing = graphData.nodes.find((n) => n.id === item.id);
      if (existing) {
        setSelectedNode(existing);
        setTimeout(() => fgRef.current?.flyToNode(existing.id), 50);
        return;
      }

      const result = await fetchNode(item.type, item.id);
      if (!result) return;

      const existingIds = new Set(graphData.nodes.map((n) => n.id));
      const existingLinkKeys = new Set(
        graphData.links.map((l) => {
          const s = typeof l.source === "object" ? l.source.id : l.source;
          const t = typeof l.target === "object" ? l.target.id : l.target;
          return `${s}->${t}`;
        })
      );

      const newNodes = result.nodes.filter((n) => !existingIds.has(n.id));
      const newLinks = result.links.filter((l) => {
        const key = `${l.source}->${l.target}`;
        return !existingLinkKeys.has(key);
      });

      if (newNodes.length === 0 && newLinks.length === 0) return;

      const updated = {
        nodes: [...graphData.nodes, ...newNodes],
        links: [...graphData.links, ...newLinks],
      };
      setGraphData(updated);

      const addedTarget = newNodes.find((n) => n.id === item.id) || newNodes[0];
      if (addedTarget) {
        setSelectedNode(addedTarget);
        // Wait for the physics to position the new node, then fly to it
        setTimeout(() => fgRef.current?.flyToNode(addedTarget.id), 800);
      }
    },
    [graphData]
  );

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
            <span style={{ fontSize: 13, color: "#9ca3af" }}>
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

      {/* Search */}
      {graphData && (
        <SearchBar
          graphData={graphData}
          onSelect={handleSearchSelect}
          onAddNode={handleAddNode}
        />
      )}

      {/* 3D Graph */}
      {graphData && (
        <ForceGraph
          ref={fgRef}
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
    background: "linear-gradient(180deg, rgba(245,245,244,0.95) 0%, rgba(245,245,244,0) 100%)",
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
    color: "#1a1a1a",
  },
  logoIcon: {
    color: "#3b82f6",
    marginRight: 4,
  },
  tagline: {
    fontSize: 13,
    color: "#6b7280",
    fontWeight: 400,
  },
  legend: {
    display: "flex",
    gap: 16,
    fontSize: 12,
    color: "#6b7280",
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
    background: "rgba(245,245,244,0.92)",
    zIndex: 200,
    gap: 16,
  },
  spinner: {
    width: 40,
    height: 40,
    border: "3px solid #e5e5e5",
    borderTopColor: "#3b82f6",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
  },
  loadingText: {
    textAlign: "center",
    fontSize: 16,
    color: "#1a1a1a",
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
    background: "rgba(255,255,255,0.9)",
    border: "1px solid #e5e5e5",
    borderRadius: 8,
    padding: "8px 20px",
    fontSize: 13,
    color: "#6b7280",
    zIndex: 50,
    pointerEvents: "none",
  },
};
