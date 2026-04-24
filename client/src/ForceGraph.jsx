import { useEffect, useRef, useCallback } from "react";
import ForceGraph3D from "3d-force-graph";
import SpriteText from "three-spritetext";

const PARTY_COLORS = {
  R: "#ef4444",
  D: "#3b82f6",
  ID: "#a855f7",
  I: "#a855f7",
};

export default function ForceGraph({ graphData, onNodeClick, selectedNodeId }) {
  const containerRef = useRef(null);
  const fgRef = useRef(null);

  const handleNodeClick = useCallback(
    (node) => {
      if (!fgRef.current) return;

      // Fly camera to node
      const distance = 120;
      const distRatio = 1 + distance / Math.hypot(node.x, node.y, node.z);
      fgRef.current.cameraPosition(
        { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio },
        node,
        1500
      );

      onNodeClick?.(node);
    },
    [onNodeClick]
  );

  useEffect(() => {
    if (!containerRef.current || !graphData) return;

    const fg = ForceGraph3D()(containerRef.current)
      .backgroundColor("#0a0e17")
      .width(containerRef.current.clientWidth)
      .height(containerRef.current.clientHeight)
      .nodeLabel((node) =>
        node.type === "bill"
          ? `📜 ${node.title}`
          : `${node.name} (${node.party}-${node.state})`
      )
      .nodeColor((node) => {
        if (node.id === selectedNodeId) return "#eab308";
        if (node.type === "bill") return "#22c55e";
        return PARTY_COLORS[node.party] || "#64748b";
      })
      .nodeVal((node) => node.val || 5)
      .nodeThreeObject((node) => {
        if (node.type !== "legislator") return undefined;
        const sprite = new SpriteText(node.name?.split(" ").pop() || "");
        sprite.color = PARTY_COLORS[node.party] || "#94a3b8";
        sprite.textHeight = 2.5;
        sprite.fontWeight = "600";
        return sprite;
      })
      .nodeThreeObjectExtend(true)
      .linkColor((link) => {
        if (link.type === "sponsored") return "rgba(234, 179, 8, 0.6)";
        if (link.type === "cosponsored") return "rgba(59, 130, 246, 0.3)";
        return "rgba(100, 116, 139, 0.15)";
      })
      .linkWidth((link) => (link.type === "sponsored" ? 2 : 0.5))
      .linkDirectionalParticles((link) => (link.type === "sponsored" ? 2 : 0))
      .linkDirectionalParticleWidth(2)
      .d3Force("charge").strength(-80);

    fg.d3Force("link").strength((link) => link.strength || 0.3);

    fg.onNodeClick(handleNodeClick);
    fg.graphData(graphData);
    fgRef.current = fg;

    const handleResize = () => {
      if (containerRef.current && fgRef.current) {
        fgRef.current
          .width(containerRef.current.clientWidth)
          .height(containerRef.current.clientHeight);
      }
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      fg._destructor?.();
    };
  }, [graphData, handleNodeClick, selectedNodeId]);

  // Re-render node colors when selection changes
  useEffect(() => {
    if (fgRef.current && graphData) {
      fgRef.current.nodeColor(fgRef.current.nodeColor());
    }
  }, [selectedNodeId, graphData]);

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: "100%", position: "absolute", inset: 0 }}
    />
  );
}
