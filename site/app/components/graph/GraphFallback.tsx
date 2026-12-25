import {
  clinicalGraph,
  graphSelection,
  NODE_COLORS,
  type GraphView,
  type NodeType,
} from "../../lib/clinicalGraph";
import styles from "./GraphResearch.module.css";
export default function GraphFallback({
  view,
  selected,
  admission,
  onSelect,
}: {
  view: GraphView;
  selected: NodeType;
  admission: number | null;
  onSelect: (type: NodeType) => void;
}) {
  const { nodes, links } = clinicalGraph(view);
  const { roots, connected } = graphSelection(view, selected, admission);
  const point = (id: string) => {
    const p = nodes.find((n) => n.id === id)!.position;
    return [400 + p[0] * 75, 255 - p[1] * 68];
  };
  return (
    <svg
      className={styles.fallback}
      viewBox="0 0 800 490"
      role="img"
      aria-label={
        view === "schema"
          ? "Neo4j schema: Patient links to Admission, which links to Drug, Condition, Outcome, and Observation. NEXT connects Admission to Admission."
          : "Illustrative patient journey with three successive admissions and their clinical relationships"
      }
    >
      <defs>
        <marker
          id={`arrow-${view}`}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0 0L10 5L0 10z" fill="#b7a19b" />
        </marker>
      </defs>
      {links.map((l, i) => {
        const [x1, y1] = point(l.source),
          [x2, y2] = point(l.target);
        const self = l.source === l.target;
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        return (
          <g
            key={i}
            opacity={roots.has(l.source) || roots.has(l.target) ? 1 : 0.35}
          >
            <path
              d={
                self
                  ? `M${x1 - 17} ${y1 - 28}C${x1 - 95} ${y1 - 132} ${x1 + 95} ${y1 - 132} ${x1 + 17} ${y1 - 28}`
                  : `M${x1} ${y1}L${x2 - ((x2 - x1) / len) * 32} ${y2 - ((y2 - y1) / len) * 32}`
              }
              fill="none"
              stroke={l.type === "NEXT" ? "#ff8a8f" : "#8d746f"}
              strokeWidth={l.type === "NEXT" ? 2 : 1}
              markerEnd={`url(#arrow-${view})`}
            />
            {(view === "schema" || l.type === "NEXT") && (
              <text
                x={self ? x1 : (x1 + x2) / 2}
                y={self ? y1 - 107 : (y1 + y2) / 2 - 9}
                textAnchor="middle"
                fontSize="12"
                fill="#c4b0aa"
                stroke="#140a0d"
                strokeWidth="4"
                paintOrder="stroke"
              >
                {l.type}
              </text>
            )}
          </g>
        );
      })}
      {nodes.map((n) => {
        const [x, y] = point(n.id);
        return (
          <g
            key={n.id}
            opacity={connected.has(n.id) ? 1 : 0.4}
            onClick={() => onSelect(n.type)}
            style={{ cursor: "pointer" }}
          >
            <circle
              cx={x}
              cy={y}
              r={view === "schema" ? 30 : 21}
              fill={NODE_COLORS[n.type]}
              fillOpacity={roots.has(n.id) ? 0.28 : 0.12}
              stroke={NODE_COLORS[n.type]}
              strokeWidth={roots.has(n.id) ? 2.5 : 1}
            />
            <circle cx={x} cy={y} r="5" fill={NODE_COLORS[n.type]} />
            <text
              x={x}
              y={y + (view === "schema" ? 49 : 36)}
              textAnchor="middle"
              fontSize={view === "schema" ? 15 : 12}
              fill="#f6eee6"
              stroke="#140a0d"
              strokeWidth="5"
              paintOrder="stroke"
            >
              {n.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
