import { possibleOf, sureOf, type Access, type Counts } from "../utils/tables";
import classes from "./Tables.module.css";

/** As wide as a mark gets. */
const LARGEST = 15;
/** A mark grows with the declarations behind it, by the square root, so that a few already show. */
const sizeOf = (declarations: number) => Math.min(LARGEST, 5 + 2.6 * Math.sqrt(declarations));

/** A circle for reads and a square for writes; hollow where every use behind it is a candidate. */
function Shape({ access, x, y, size, hollow }: { access: Access; x: number; y: number; size: number; hollow: boolean }) {
  // Half the stroke lies outside the shape.
  const side = hollow ? size - 1.6 : size;
  const shared = { className: classes.mark, "data-access": access, "data-hollow": hollow || undefined };
  return access === "READS" ? (
    <circle {...shared} cx={x} cy={y} r={side / 2} />
  ) : (
    <rect {...shared} x={x - (side * 0.9) / 2} y={y - (side * 0.9) / 2} width={side * 0.9} height={side * 0.9} rx={1.5} />
  );
}

/** One mark by itself, as a legend and a heading use it. */
export function AccessMark({ access, hollow = false }: { access: Access; hollow?: boolean }) {
  return (
    <svg width={14} height={14} aria-hidden="true" style={{ flexShrink: 0 }}>
      <Shape access={access} x={7} y={7} size={11} hollow={hollow} />
    </svg>
  );
}

const PLACES: { access: Access; x: number }[] = [
  { access: "READS", x: 8 },
  { access: "WRITES", x: 24 },
];

/** What one cell shows: reads on the left and writes on the right, each as large as its declarations are many. */
export default function TableUseMark({ counts }: { counts: Counts }) {
  return (
    <svg width={32} height={20} aria-hidden="true" className={classes.marks}>
      {PLACES.map(({ access, x }) => {
        const sure = sureOf(counts, access);
        const all = sure + possibleOf(counts, access);
        return all > 0 && <Shape key={access} access={access} x={x} y={10} size={sizeOf(all)} hollow={sure === 0} />;
      })}
    </svg>
  );
}
