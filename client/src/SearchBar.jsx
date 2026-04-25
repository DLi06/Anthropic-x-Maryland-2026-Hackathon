import { useState, useEffect, useRef, useCallback } from "react";
import { searchNodes } from "./api.js";

export default function SearchBar({ graphData, onSelect, onAddNode }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const debounceRef = useRef(null);

  const doSearch = useCallback(
    (q) => {
      const trimmed = q.trim().toLowerCase();
      if (trimmed.length < 2) {
        setResults([]);
        return;
      }

      // First: local matches from the existing graph
      const local = (graphData?.nodes || [])
        .filter((n) => {
          const text = (n.name || n.title || n.bill_id || n.id).toLowerCase();
          return text.includes(trimmed);
        })
        .slice(0, 5)
        .map((n) => ({
          ...n,
          label: n.name || n.title || n.bill_id,
          sublabel:
            n.type === "bill"
              ? n.bill_id
              : `${n.party === "R" ? "Republican" : n.party === "D" ? "Democrat" : "Independent"} — ${n.state}`,
          inGraph: true,
        }));

      setResults(local);

      // Then: remote search for nodes not in the graph
      setLoading(true);
      searchNodes(trimmed).then((remote) => {
        const existingIds = new Set((graphData?.nodes || []).map((n) => n.id));
        const remoteTagged = remote.map((r) => ({
          ...r,
          inGraph: existingIds.has(r.id),
        }));

        // Merge: local first, then remote not already shown
        const localIds = new Set(local.map((l) => l.id));
        const merged = [
          ...local,
          ...remoteTagged.filter((r) => !localIds.has(r.id)),
        ].slice(0, 10);

        setResults(merged);
        setLoading(false);
      });
    },
    [graphData]
  );

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      setOpen(false);
      return;
    }
    setOpen(true);
    debounceRef.current = setTimeout(() => doSearch(query), 200);
    return () => clearTimeout(debounceRef.current);
  }, [query, doSearch]);

  const handleSelect = (item) => {
    setQuery("");
    setResults([]);
    setOpen(false);
    setActiveIdx(-1);

    if (item.inGraph) {
      onSelect(item);
    } else {
      onAddNode(item);
    }
  };

  const handleKeyDown = (e) => {
    if (!open || !results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && activeIdx >= 0) {
      e.preventDefault();
      handleSelect(results[activeIdx]);
    } else if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div style={styles.wrapper}>
      <div style={styles.inputWrap}>
        <svg style={styles.icon} viewBox="0 0 20 20" fill="currentColor">
          <path
            fillRule="evenodd"
            d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
            clipRule="evenodd"
          />
        </svg>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIdx(-1);
          }}
          onFocus={() => results.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          onKeyDown={handleKeyDown}
          placeholder="Search members, bills (e.g. HR 1, S 3027)..."
          style={styles.input}
        />
        {loading && <div style={styles.miniSpinner} />}
      </div>

      {open && results.length > 0 && (
        <div style={styles.dropdown}>
          {results.map((item, i) => (
            <button
              key={item.id}
              style={{
                ...styles.resultItem,
                background: i === activeIdx ? "#f3f4f6" : "transparent",
              }}
              onMouseEnter={() => setActiveIdx(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(item);
              }}
            >
              <span style={styles.resultBadge(item)}>
                {item.type === "bill" ? "BILL" : item.party || "?"}
              </span>
              <div style={styles.resultText}>
                <span style={styles.resultLabel}>{item.label}</span>
                <span style={styles.resultSub}>{item.sublabel}</span>
              </div>
              {!item.inGraph && (
                <span style={styles.addTag}>+ Add</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  wrapper: {
    position: "absolute",
    top: 14,
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 60,
    width: 420,
    maxWidth: "calc(100vw - 500px)",
  },
  inputWrap: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },
  icon: {
    position: "absolute",
    left: 12,
    width: 16,
    height: 16,
    color: "#9ca3af",
    pointerEvents: "none",
  },
  input: {
    width: "100%",
    padding: "9px 12px 9px 36px",
    fontSize: 14,
    fontFamily: "Inter, system-ui, sans-serif",
    background: "#ffffff",
    border: "1px solid #e5e5e5",
    borderRadius: 8,
    outline: "none",
    color: "#1a1a1a",
    boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    transition: "border-color 0.15s, box-shadow 0.15s",
  },
  miniSpinner: {
    position: "absolute",
    right: 12,
    width: 14,
    height: 14,
    border: "2px solid #e5e5e5",
    borderTopColor: "#3b82f6",
    borderRadius: "50%",
    animation: "spin 0.6s linear infinite",
  },
  dropdown: {
    marginTop: 4,
    background: "#ffffff",
    border: "1px solid #e5e5e5",
    borderRadius: 8,
    boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
    overflow: "hidden",
    maxHeight: 360,
    overflowY: "auto",
  },
  resultItem: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 14px",
    border: "none",
    borderBottom: "1px solid #f5f5f5",
    cursor: "pointer",
    textAlign: "left",
    fontFamily: "Inter, system-ui, sans-serif",
    transition: "background 0.1s",
  },
  resultBadge: (item) => ({
    flexShrink: 0,
    padding: "2px 6px",
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: "0.04em",
    color: "#fff",
    background:
      item.type === "bill"
        ? "#16a34a"
        : item.party === "R"
        ? "#ef4444"
        : item.party === "D"
        ? "#3b82f6"
        : "#a855f7",
  }),
  resultText: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: 2,
  },
  resultLabel: {
    fontSize: 13,
    fontWeight: 600,
    color: "#1a1a1a",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  resultSub: {
    fontSize: 11,
    color: "#6b7280",
  },
  addTag: {
    flexShrink: 0,
    fontSize: 11,
    fontWeight: 600,
    color: "#3b82f6",
    padding: "2px 8px",
    borderRadius: 4,
    background: "#eff6ff",
  },
};
