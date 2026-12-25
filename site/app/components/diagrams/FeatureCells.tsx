// Repeated SVG patterns keep the 195-cell diagrams precise without hundreds of DOM nodes.
export default function FeatureCells({
  id,
  groups,
  x = 0,
  y = 0,
  pitchX = 30,
  pitchY = 30,
  width = 22,
  height = 22,
  inset = 3,
}: {
  id: string;
  groups: { count: number; color: string; opacity?: number }[];
  x?: number;
  y?: number;
  pitchX?: number;
  pitchY?: number;
  width?: number;
  height?: number;
  inset?: number;
}) {
  let offset = 0;
  return (
    <g>
      <defs>
        {groups.map((group, i) => (
          <pattern
            id={`${id}-${i}`}
            key={i}
            x={x}
            y={y}
            width={pitchX}
            height={pitchY}
            patternUnits="userSpaceOnUse"
          >
            <rect
              x={inset}
              y={inset}
              width={width}
              height={height}
              rx={Math.min(width, height) / 2}
              fill={group.color}
            />
          </pattern>
        ))}
      </defs>
      {groups.map((group, i) => {
        const start = offset;
        const end = (offset += group.count);
        const rows = [];
        for (let cell = start; cell < end;) {
          const count = Math.min(end - cell, 15 - (cell % 15));
          rows.push(
            <rect
              key={cell}
              x={x + (cell % 15) * pitchX}
              y={y + Math.floor(cell / 15) * pitchY}
              width={count * pitchX}
              height={pitchY}
              fill={`url(#${id}-${i})`}
            />,
          );
          cell += count;
        }
        return (
          <g
            key={i}
            opacity={group.opacity ?? 1}
            style={{ transition: "opacity .2s" }}
          >
            {rows}
          </g>
        );
      })}
    </g>
  );
}
