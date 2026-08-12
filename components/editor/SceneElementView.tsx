import { memo } from "react";
import { dashArray, elementPath, smoothFreehandPath } from "@/core/editor/rough";
import type { SceneElement } from "@/core/editor/types";

interface Props {
  element: SceneElement;
  selected: boolean;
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
      return <path {...common} d={`M ${x+s*.22} ${y+s*.7}h${s*.55}a${s*.18} ${s*.18} 0 0 0 0-${s*.36} ${s*.27} ${s*.27} 0 0 0-${s*.5}-.09A${s*.22} ${s*.22} 0 0 0 ${x+s*.22} ${y+s*.7}Z`}/>;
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
      return <g {...common}><path d={`M ${x+s*.5} ${y+s*.08}c0 ${s*.22}-${s*.14} ${s*.4}-${s*.34} ${s*.42} ${s*.2} ${s*.03} ${s*.34} ${s*.2} ${s*.34} ${s*.42} 0-${s*.22} ${s*.14}-${s*.39} ${s*.34}-${s*.42}-${s*.34}-${s*.04}-${s*.34}-${s*.42}Z`}/><path d={`M ${x+s*.76} ${y+s*.58}v${s*.28}M${x+s*.62} ${y+s*.72}h${s*.28}`}/></g>;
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

function SceneElementViewBase({ element, selected, onPointerDown, onDoubleClick }: Props) {
  const { style } = element;
  const isText = element.kind === "text";
  const noShape = isText;
  const path = !noShape ? elementPath(element) : "";
  const labelX = element.x + element.width / 2;
  const labelY = element.y + element.height / 2;
  const hasRoughDouble = style.roughness > 0 && !["freehand", "text"].includes(element.kind);
  const iconSize = Math.min(Math.max(28, element.height * .38), 44);
  const iconTop = element.y + Math.max(10, element.height * .15);
  const textY = element.kind === "icon" ? element.y + element.height - 18 : labelY;
  const lines = (element.label ?? "").split("\n");

  return (
    <g
      data-element-id={element.id}
      className={`scene-element${selected ? " is-selected" : ""}`}
      onPointerDown={(event) => onPointerDown(event, element)}
      onDoubleClick={() => onDoubleClick(element)}
      opacity={style.opacity}
    >
      {!noShape && (
        <>
          <path
            d={path}
            fill={element.kind === "freehand" || element.kind === "line" || element.kind === "arrow" ? "none" : style.fill}
            stroke={style.stroke}
            strokeWidth={style.strokeWidth}
            strokeDasharray={dashArray(style.strokeStyle, style.strokeWidth)}
            strokeLinecap="round"
            strokeLinejoin="round"
            markerEnd={element.kind === "arrow" ? "url(#arrowhead)" : undefined}
            vectorEffect="non-scaling-stroke"
          />
          {hasRoughDouble && (
            <path
              d={elementPath(element, 1)}
              fill="none"
              stroke={style.stroke}
              strokeWidth={Math.max(.6, style.strokeWidth * .48)}
              strokeDasharray={dashArray(style.strokeStyle, style.strokeWidth)}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={.45}
              vectorEffect="non-scaling-stroke"
            />
          )}
        </>
      )}
      {element.kind === "icon" && <IconGlyph iconKey={element.iconKey} x={labelX - iconSize / 2} y={iconTop} size={iconSize} color={style.stroke}/>} 
      {element.label && lines.map((line, index) => (
        <text
          key={`${element.id}-line-${index}`}
          x={style.textAlign === "left" ? element.x + 10 : style.textAlign === "right" ? element.x + element.width - 10 : labelX}
          y={textY + (index - (lines.length - 1) / 2) * style.fontSize * 1.15}
          textAnchor={style.textAlign === "left" ? "start" : style.textAlign === "right" ? "end" : "middle"}
          dominantBaseline="middle"
          fill={style.stroke}
          fontFamily="var(--font-geist-sans)"
          fontSize={style.fontSize}
          fontWeight={element.kind === "note" ? 520 : 450}
          style={{ userSelect: "none", pointerEvents: "none" }}
        >{line}</text>
      ))}
      {element.kind === "freehand" && selected && (
        <path d={smoothFreehandPath(element.points.map((p) => ({ x: element.x + p.x, y: element.y + p.y })))} fill="none" stroke="transparent" strokeWidth={16}/>
      )}
    </g>
  );
}

export const SceneElementView = memo(SceneElementViewBase);
