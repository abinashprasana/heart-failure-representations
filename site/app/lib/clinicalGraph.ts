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
  Patient: "#d4b989",
  Admission: "#ed929c",
  Condition: "#d6c877",
  Drug: "#89b8df",
  Observation: "#79b7b4",
  Outcome: "#c8a6cb",
};
export const NODE_DESCRIPTIONS: Record<NodeType, string> = {
  Patient:
    "The patient node links to their admissions through HAS_ADMISSION. The base journey graph has no direct patient-to-patient edge.",
  Admission:
    "The centre of each hospital stay. It links to the conditions, drugs, observations, and outcome recorded for that admission. NEXT connects successive admissions for the same patient.",
  Condition:
    "Diagnosis categories recorded during an admission, connected through HAS_CONDITION. These are distinct from the patient-level similarity links used by GraphSAGE.",
  Drug: "Medication categories connected to an admission through HAS_DRUG. Repeated categories can connect different parts of a clinical history.",
  Observation:
    "Laboratory observations associated with an admission through HAS_OBSERVATION. They retain their place in the patient's admission history.",
  Outcome:
    "The recorded admission outcome, connected through HAS_OUTCOME. It describes a label stored in the research graph, not a live prediction or a recommendation.",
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
      position: [-3.7, 1.8, 0],
    },
  ];
  const links: GraphLink[] = [];
  for (let i = 0; i < 3; i++) {
    const x = -2.4 + i * 2.6;
    const id = `admission-${i}`;
    nodes.push({
      id,
      type: "Admission",
      label: `Admission ${i + 1}`,
      position: [x, 0, 0],
    });
    links.push({ source: "patient", target: id, type: "HAS_ADMISSION" });
    if (i)
      links.push({ source: `admission-${i - 1}`, target: id, type: "NEXT" });
    const positions: [NodeType, [number, number, number]][] = [
      ["Drug", [x - 0.3, 1.6, -0.9]],
      ["Condition", [x + 0.2, -1.6, 0.8]],
      ["Observation", [x - 0.6, -2.6, -0.4]],
      ["Outcome", [x + 0.5, 0.9, 1.5]],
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
