import { memo } from "react";
import { freehandOutlinePath, roughElementPaths } from "@/core/editor/rough";
import type { SceneElement } from "@/core/editor/types";

interface Props {
  element: SceneElement;
  selected: boolean;
  erasing?: boolean;
  onPointerDown: (event: React.PointerEvent<SVGGElement>, element: SceneElement) => void;
  onDoubleClick: (element: SceneElement) => void;
}

function IconGlyph({ iconKey, x, y, size, color }: { iconKey?: string; x: number; y: number; size: number; color: string }) {
  const s = size;
  const common = { fill: "none", stroke: color, strokeWidth: Math.max(1.5, s / 18), strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (iconKey) {
    case "database":
      return <g {...common}><ellipse cx={x + s / 2} cy={y + s * .2} rx={s * .34} ry={s * .13}/><path d={`M ${x+s*.16} ${y+s*.2}v${s*.52}c0 ${s*.17} ${s*.68} ${s*.17} ${s*.68} 0v-${s*.52}`}/><path d={`M ${x+s*.16} ${y+s*.46}c0 ${s*.17} ${s*.68} ${s*.17} ${s*.68} 0`}/></g>;
    case "cloud":
      return <path {...common} d={`M ${x + s * .2} ${y + s * .72} C ${x + s * .08} ${y + s * .72} ${x + s * .08} ${y + s * .5} ${x + s * .28} ${y + s * .5} C ${x + s * .27} ${y + s * .27} ${x + s * .56} ${y + s * .18} ${x + s * .68} ${y + s * .42} C ${x + s * .92} ${y + s * .4} ${x + s * .96} ${y + s * .72} ${x + s * .76} ${y + s * .72} Z`}/>;
    case "server":
      return <g {...common}><rect x={x+s*.17} y={y+s*.12} width={s*.66} height={s*.76} rx={s*.08}/><path d={`M ${x+s*.17} ${y+s*.37}h${s*.66}M${x+s*.17} ${y+s*.63}h${s*.66}`}/><circle cx={x+s*.28} cy={y+s*.25} r={s*.025} fill={color}/><circle cx={x+s*.28} cy={y+s*.5} r={s*.025} fill={color}/><circle cx={x+s*.28} cy={y+s*.76} r={s*.025} fill={color}/></g>;
    case "browser":
      return <g {...common}><rect x={x+s*.1} y={y+s*.16} width={s*.8} height={s*.68} rx={s*.05}/><path d={`M ${x+s*.1} ${y+s*.34}h${s*.8}`}/><circle cx={x+s*.2} cy={y+s*.25} r={s*.022} fill={color}/><circle cx={x+s*.28} cy={y+s*.25} r={s*.022} fill={color}/></g>;
    case "mobile":
      return <g {...common}><rect x={x+s*.3} y={y+s*.08} width={s*.4} height={s*.84} rx={s*.08}/><path d={`M ${x+s*.43} ${y+s*.17}h${s*.14}M${x+s*.47} ${y+s*.82}h${s*.06}`}/></g>;
    case "user":
      return <g {...common}><circle cx={x+s*.5} cy={y+s*.3} r={s*.17}/><path d={`M ${x+s*.18} ${y+s*.84}c${s*.05}-${s*.25} ${s*.2}-${s*.36} ${s*.32}-${s*.36}s${s*.27} ${s*.11} ${s*.32} ${s*.36}`}/></g>;
    case "lock":
      return <g {...common}><rect x={x+s*.22} y={y+s*.4} width={s*.56} height={s*.44} rx={s*.07}/><path d={`M ${x+s*.34} ${y+s*.4}v-${s*.12}a${s*.16} ${s*.16} 0 0 1 ${s*.32} 0v${s*.12}`}/><circle cx={x+s*.5} cy={y+s*.61} r={s*.035} fill={color}/></g>;
    case "queue":
      return <g {...common}><rect x={x+s*.12} y={y+s*.2} width={s*.62} height={s*.45} rx={s*.06}/><path d={`M ${x+s*.26} ${y+s*.65}l-${s*.1} ${s*.14}M${x+s*.28} ${y+s*.33}h${s*.3}M${x+s*.28} ${y+s*.45}h${s*.22}`}/><path d={`M ${x+s*.48} ${y+s*.77}h${s*.32}`}/></g>;
    case "api":
      return <g {...common}><path d={`M ${x+s*.22} ${y+s*.3}l-${s*.18} ${s*.2} ${s*.18} ${s*.2}M${x+s*.78} ${y+s*.3}l${s*.18} ${s*.2}-${s*.18} ${s*.2}M${x+s*.6} ${y+s*.2}l-${s*.2} ${s*.6}`}/></g>;
    case "sparkles":
      return <g {...common}><path d={`M ${x + s * .5} ${y + s * .08} L ${x + s * .62} ${y + s * .38} L ${x + s * .9} ${y + s * .5} L ${x + s * .62} ${y + s * .62} L ${x + s * .5} ${y + s * .92} L ${x + s * .38} ${y + s * .62} L ${x + s * .1} ${y + s * .5} L ${x + s * .38} ${y + s * .38} Z`}/><path d={`M ${x + s * .76} ${y + s * .58} V ${y + s * .86} M ${x + s * .62} ${y + s * .72} H ${x + s * .9}`}/></g>;
    case "document":
      return <g {...common}><path d={`M ${x+s*.25} ${y+s*.1}h${s*.33}l${s*.17} ${s*.17}v${s*.63}h-${s*.5}Z`}/><path d={`M ${x+s*.58} ${y+s*.1}v${s*.18}h${s*.17}M${x+s*.35} ${y+s*.5}h${s*.3}M${x+s*.35} ${y+s*.65}h${s*.24}`}/></g>;
    case "image":
      return <g {...common}><rect x={x+s*.12} y={y+s*.16} width={s*.76} height={s*.68} rx={s*.06}/><circle cx={x+s*.35} cy={y+s*.38} r={s*.08}/><path d={`M ${x+s*.2} ${y+s*.76}l${s*.22}-${s*.23} ${s*.14} ${s*.13} ${s*.12}-${s*.12} ${s*.13} ${s*.22}`}/></g>;
    case "data":
      return <path {...common} d={`M ${x+s*.26} ${y+s*.18}h${s*.62}l-${s*.14} ${s*.64}h-${s*.62}Z`}/>;
    case "dashboard":
      return <g {...common}><rect x={x+s*.1} y={y+s*.14} width={s*.8} height={s*.72} rx={s*.05}/><path d={`M ${x+s*.1} ${y+s*.34}h${s*.8}M${x+s*.38} ${y+s*.34}v${s*.52}M${x+s*.49} ${y+s*.48}h${s*.28}M${x+s*.49} ${y+s*.61}h${s*.2}`}/></g>;
    case "bot":
      return <g {...common}><rect x={x+s*.16} y={y+s*.28} width={s*.68} height={s*.54} rx={s*.12}/><path d={`M ${x+s*.5} ${y+s*.28}v-${s*.12}M${x+s*.34} ${y+s*.59}h.01M${x+s*.66} ${y+s*.59}h.01`}/><circle cx={x+s*.5} cy={y+s*.13} r={s*.035}/></g>;
    default:
      return <g {...common}><rect x={x+s*.15} y={y+s*.15} width={s*.7} height={s*.7} rx={s*.12}/><path d={`M ${x+s*.32} ${y+s*.5}h${s*.36}M${x+s*.5} ${y+s*.32}v${s*.36}`}/></g>;
  }
}

function SceneElementViewBase({ element, selected, erasing = false, onPointerDown, onDoubleClick }: Props) {
  const { style } = element;
  const isText = element.kind === "text";
  const noShape = isText;
  const paths = !noShape && element.kind !== "freehand" ? roughElementPaths(element) : [];
  const labelX = element.x + element.width / 2;
  const labelY = element.y + element.height / 2;
  const iconSize = Math.min(Math.max(28, element.height * .38), 44);
  const iconTop = element.y + Math.max(10, element.height * .15);
  const textY = element.kind === "icon" ? element.y + element.height - 18 : labelY;
  const lines = (element.label ?? "").split("\n");

  return (
    <g
      data-element-id={element.id}
      className={`scene-element${selected ? " is-selected" : ""}${erasing ? " is-erasing" : ""}`}
      onPointerDown={(event) => onPointerDown(event, element)}
      onDoubleClick={() => onDoubleClick(element)}
      opacity={style.opacity}
    >
      {(element.kind === "rectangle" || element.kind === "note" || element.kind === "icon" || element.kind === "text") && <rect className="element-hit-target" x={element.x} y={element.y} width={Math.max(1, element.width)} height={Math.max(1, element.height)} fill="transparent" stroke="none" pointerEvents="all"/>}
      {element.kind === "ellipse" && <ellipse className="element-hit-target" cx={element.x + element.width / 2} cy={element.y + element.height / 2} rx={Math.max(1, element.width / 2)} ry={Math.max(1, element.height / 2)} fill="transparent" stroke="none" pointerEvents="all"/>}
      {element.kind === "diamond" && <polygon className="element-hit-target" points={`${labelX},${element.y} ${element.x + element.width},${labelY} ${labelX},${element.y + element.height} ${element.x},${labelY}`} fill="transparent" stroke="none" pointerEvents="all"/>}
      {(element.kind === "arrow" || element.kind === "line") && <path className="element-hit-target" d={`M ${element.x} ${element.y} L ${element.x + element.width} ${element.y + element.height}`} fill="none" stroke="transparent" strokeWidth={Math.max(14, style.strokeWidth * 5)} strokeLinecap="round" pointerEvents="stroke"/>}
      {element.kind === "freehand" && <path className="element-hit-target" d={freehandOutlinePath(element.points.map((point) => ({ x: element.x + point.x, y: element.y + point.y, pressure: point.pressure })), Math.max(12, style.strokeWidth * 4))} fill="transparent" stroke="transparent" strokeWidth={12} pointerEvents="all"/>}
      {!noShape && element.kind !== "freehand" && paths.map((path, index) => (
        <path key={`${element.id}-rough-${index}`} d={path.d} fill={path.fill ?? "none"} stroke={path.stroke === "none" ? undefined : path.stroke} strokeWidth={path.strokeWidth} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      ))}
      {element.kind === "freehand" && <path d={freehandOutlinePath(element.points.map((point) => ({ x: element.x + point.x, y: element.y + point.y, pressure: point.pressure })), style.strokeWidth, !element.points.some((point) => point.pressure !== undefined))} fill={style.stroke} stroke="none"/>}
      {element.kind === "icon" && <IconGlyph iconKey={element.iconKey} x={labelX - iconSize / 2} y={iconTop} size={iconSize} color={style.stroke}/>} 
      {element.label && lines.map((line, index) => (
        <text
          key={`${element.id}-line-${index}`}
          x={style.textAlign === "left" ? element.x + 10 : style.textAlign === "right" ? element.x + element.width - 10 : labelX}
          y={textY + (index - (lines.length - 1) / 2) * style.fontSize * 1.15}
          textAnchor={style.textAlign === "left" ? "start" : style.textAlign === "right" ? "end" : "middle"}
          dominantBaseline="middle"
          fill={style.stroke}
          fontFamily={style.fontFamily === "hand" ? "var(--font-hand), cursive" : style.fontFamily === "mono" ? "var(--font-geist-mono), monospace" : "var(--font-geist-sans), sans-serif"}
          fontSize={style.fontSize}
          fontWeight={element.kind === "note" ? 520 : 450}
          style={{ userSelect: "none", pointerEvents: "none" }}
        >{line}</text>
      ))}
    </g>
  );
}

export const SceneElementView = memo(SceneElementViewBase);
