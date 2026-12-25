// Schema: dissertation Figure 3.7 and Section 3.4.2. All instance positions/data are illustrative.
export const NODE_TYPES = [
  "Patient",
  "Admission",
  "Condition",
  "Drug",
  "Observation",
  "Outcome",
] as const;
export type NodeType = (typeof NODE_TYPES)[number];
export type GraphView = "schema" | "journey";
export type GraphNode = {
  id: string;
  type: NodeType;
  label: string;
  position: [number, number, number];
};
export type GraphLink = {
  source: string;
  target: string;
  type:
    | "HAS_ADMISSION"
    | "NEXT"
    | "HAS_CONDITION"
    | "HAS_DRUG"
    | "HAS_OBSERVATION"
    | "HAS_OUTCOME";
};
export const NODE_COLORS: Record<NodeType, string> = {
  Patient: "#f1d9b0",
  Admission: "#e0364c",
  Condition: "#e7b66b",
  Drug: "#7fa7c4",
  Observation: "#8fc0b4",
  Outcome: "#b98bb0",
};
export const NODE_DESCRIPTIONS: Record<NodeType, string> = {
  Patient:
    "One node for each person, joined to their own admissions. Two patients are never joined directly here.",
  Admission:
    "The middle of everything. Each hospital stay holds on to what was recorded during it, and NEXT leads to the same person's following stay.",
  Condition:
    "Groups of diagnosis codes. Patients share these nodes, so one condition can sit between thousands of admissions.",
  Drug: "Groups of medication, shared in the same way. The same drug group can turn up in several of one person's stays.",
  Observation:
    "The lab tests I kept, joined to every admission where one was recorded.",
  Outcome:
    "Only two of these: heart failure or not. It's the label from the study, not a prediction.",
};
/**
 * What the real twelve-month graph held: totals only, from the loader's own summary
 * (training and test patients).
 */
export const GRAPH_TOTALS: Record<NodeType, { nodes: number; links: number; link: string }> = {
  Patient: { nodes: 3716, links: 9391, link: "HAS_ADMISSION" },
  Admission: { nodes: 9391, links: 5675, link: "NEXT" },
  Condition: { nodes: 130, links: 77798, link: "HAS_CONDITION" },
  Drug: { nodes: 14, links: 55557, link: "HAS_DRUG" },
  Observation: { nodes: 15, links: 121752, link: "HAS_OBSERVATION" },
  Outcome: { nodes: 2, links: 9391, link: "HAS_OUTCOME" },
};
export function clinicalGraph(view: GraphView): {
  nodes: GraphNode[];
  links: GraphLink[];
} {
  if (view === "schema")
    return {
      nodes: [
        {
          id: "patient",
          type: "Patient",
          label: "Patient",
          position: [-3.1, 0, 0],
        },
        {
          id: "admission",
          type: "Admission",
          label: "Admission",
          position: [-0.5, 0, 0],
        },
        { id: "drug", type: "Drug", label: "Drug", position: [1.5, 2, 0.1] },
        {
          id: "condition",
          type: "Condition",
          label: "Condition",
          position: [2.7, 0.7, 0.6],
        },
        {
          id: "outcome",
          type: "Outcome",
          label: "Outcome",
          position: [2.7, -1, -0.3],
        },
        {
          id: "observation",
          type: "Observation",
          label: "Observation",
          position: [1.2, -2.2, 0.4],
        },
      ],
      links: [
        { source: "patient", target: "admission", type: "HAS_ADMISSION" },
        { source: "admission", target: "admission", type: "NEXT" },
        ...(["Drug", "Condition", "Outcome", "Observation"] as const).map(
          (type) => ({
            source: "admission",
            target: type.toLowerCase(),
            type: `HAS_${type.toUpperCase()}` as GraphLink["type"],
          }),
        ),
      ],
    };
  const nodes: GraphNode[] = [
    {
      id: "patient",
      type: "Patient",
      label: "Patient",
      position: [-4.1, 1.7, -0.6],
    },
  ];
  const links: GraphLink[] = [];
  for (let i = 0; i < 3; i++) {
    const x = -2.2 + i * 2.75;
    const z = [-0.9, 0.7, -0.5][i];
    const y = [-0.25, 0.1, -0.1][i];
    const id = `admission-${i}`;
    nodes.push({
      id,
      type: "Admission",
      label: `Admission ${i + 1}`,
      position: [x, y, z],
    });
    links.push({ source: "patient", target: id, type: "HAS_ADMISSION" });
    if (i)
      links.push({ source: `admission-${i - 1}`, target: id, type: "NEXT" });
    const positions: [NodeType, [number, number, number]][] = [
      ["Drug", [x - 0.35, y + 1.45, z - 0.75]],
      ["Condition", [x + 0.8, y - 1.2, z + 0.75]],
      ["Observation", [x - 0.85, y - 1.5, z - 0.35]],
      ["Outcome", [x + 0.75, y + 1.05, z + 0.95]],
    ];
    positions.forEach(([type, position]) => {
      const nid = `${type.toLowerCase()}-${i}`;
      nodes.push({ id: nid, type, label: `${type} ${i + 1}`, position });
      links.push({
        source: id,
        target: nid,
        type: `HAS_${type.toUpperCase()}` as GraphLink["type"],
      });
    });
  }
  return { nodes, links };
}

/** Selection is shared by WebGL and SVG so the fallback conveys the same relationships. */
export function graphSelection(
  view: GraphView,
  type: NodeType,
  admission: number | null,
) {
  const graph = clinicalGraph(view);
  const roots = new Set(
    view === "journey" && admission !== null
      ? [`admission-${admission}`]
      : graph.nodes.filter((n) => n.type === type).map((n) => n.id),
  );
  const connected = new Set(roots);
  graph.links.forEach((l) => {
    if (roots.has(l.source) || roots.has(l.target)) {
      connected.add(l.source);
      connected.add(l.target);
    }
  });
  return { roots, connected };
}
