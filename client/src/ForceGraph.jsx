import { useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from "react";
import ForceGraph3D from "3d-force-graph";
import SpriteText from "three-spritetext";

const PARTY_COLORS = {
  R: "#ef4444",
  D: "#3b82f6",
  ID: "#a855f7",
  I: "#a855f7",
};

function ForceGraphInner({ graphData, onNodeClick, selectedNodeId }, ref) {
  const containerRef = useRef(null);
  const fgRef = useRef(null);
  const selectedRef = useRef(selectedNodeId);
  const onClickRef = useRef(onNodeClick);

  selectedRef.current = selectedNodeId;
  onClickRef.current = onNodeClick;

  // Create the graph once when graphData arrives
  useEffect(() => {
    if (!containerRef.current || !graphData) return;

    // Tear down previous instance if it exists
    if (fgRef.current) {
      fgRef.current._destructor?.();
      fgRef.current = null;
    }

    const container = containerRef.current;

    const fg = ForceGraph3D()(container)
      .backgroundColor("#f5f5f4")
      .width(container.clientWidth)
      .height(container.clientHeight)
      .nodeLabel((node) =>
        node.type === "bill"
          ? `📜 ${node.title}`
          : `${node.name} (${node.party}-${node.state})`
      )
      .nodeColor((node) => {
        if (node.id === selectedRef.current) return "#eab308";
        if (node.type === "bill") return "#22c55e";
        return PARTY_COLORS[node.party] || "#64748b";
      })
      .nodeVal((node) => node.val || 5)
      .nodeThreeObject((node) => {
        if (node.type !== "legislator") return undefined;
        const sprite = new SpriteText(node.name?.split(" ").pop() || "");
        sprite.color = PARTY_COLORS[node.party] || "#6b7280";
        sprite.textHeight = 2.5;
        sprite.fontWeight = "600";
        return sprite;
      })
      .nodeThreeObjectExtend(true)
      .linkColor((link) => {
        if (link.type === "sponsored") return "#eab308";
        if (link.type === "cosponsored") return "#3b82f6";
        return "#64748b";
      })
      .linkOpacity(0.15)
      .linkWidth((link) => {
        if (link.type === "sponsored") return 1.8;
        if (link.type === "cosponsored") return 0.8;
        return 0.3;
      })
      .linkDirectionalParticles((link) => (link.type === "sponsored" ? 2 : 0))
      .linkDirectionalParticleWidth(2)
      .onNodeClick((node) => {
        if (!fgRef.current) return;
        const distance = 120;
        const distRatio = 1 + distance / Math.hypot(node.x, node.y, node.z);
        fgRef.current.cameraPosition(
          { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio },
          node,
          1500
        );
        onClickRef.current?.(node);
      });

    fg.d3Force("charge").strength(-80);
    fg.d3Force("link").strength((link) => link.strength || 0.3);

    // Tune Three.js camera controls for snappier zoom/pan
    const controls = fg.controls();
    controls.zoomSpeed = 2.5;
    controls.rotateSpeed = 1.4;
    controls.enableDamping = true;
    controls.dampingFactor = 0.15;
    controls.minDistance = 30;
    controls.maxDistance = 1200;

    fg.graphData(graphData);
    fgRef.current = fg;

    const handleResize = () => {
      if (container && fgRef.current) {
        fgRef.current
          .width(container.clientWidth)
          .height(container.clientHeight);
      }
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      fgRef.current?._destructor?.();
      fgRef.current = null;
    };
  }, [graphData]);

  // Re-render node colors when selection changes without recreating the graph
  useEffect(() => {
    if (fgRef.current) {
      fgRef.current.nodeColor(fgRef.current.nodeColor());
    }
  }, [selectedNodeId]);

  useImperativeHandle(ref, () => ({
    flyToNode(nodeId) {
      if (!fgRef.current) return;
      const node = fgRef.current.graphData().nodes.find((n) => n.id === nodeId);
      if (!node || node.x == null) return;
      const distance = 120;
      const distRatio = 1 + distance / Math.hypot(node.x, node.y, node.z);
      fgRef.current.cameraPosition(
        { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio },
        node,
        1200
      );
    },
    getInstance() {
      return fgRef.current;
    },
  }));

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: "100%", position: "absolute", inset: 0 }}
    />
  );
}

const ForceGraph = forwardRef(ForceGraphInner);
export default ForceGraph;
