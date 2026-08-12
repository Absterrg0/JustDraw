import { memo } from "react";
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowRight, ArrowUp, Copy, Minus, PanelRightClose, Trash2 } from "lucide-react";
import type { ElementStyle, SceneElement } from "@/core/editor/types";

const STROKES = ["#1d1d1f", "#4f6df5", "#e05b52", "#5f7d1b", "#6f706b"];
const FILLS = ["transparent", "#ffffff", "#e9edff", "#fff0ed", "#f1f7dd", "#fff2a8"];

interface Props {
  element: SceneElement | null;
  selectionCount: number;
  style: ElementStyle;
  visible: boolean;
  open: boolean;
  onClose: () => void;
  onStyle: (style: Partial<ElementStyle>) => void;
  toolLocked: boolean;
  onToggleToolLock: () => void;
  onLabel: (label: string) => void;
  onAction: (action: "duplicate" | "delete" | "forward" | "backward") => void;
}

function Swatch({ color, active, onClick }: { color: string; active: boolean; onClick: () => void }) {
  const transparent = color === "transparent";
  return <button type="button" className={`swatch${active ? " is-active" : ""}${transparent ? " transparent" : ""}`} style={transparent ? undefined : { background: color }} onClick={onClick} aria-label={transparent ? "No fill" : `Color ${color}`} title={transparent ? "No fill" : color}/>;
}

function Choice<T extends string | number>({ value, current, label, children, onChoose }: { value: T; current: T; label: string; children: React.ReactNode; onChoose: (value: T) => void }) {
  return <button type="button" className={value === current ? "active" : ""} onClick={() => onChoose(value)} aria-pressed={value === current} aria-label={label} title={label}>{children}</button>;
}

function InspectorBase({ element, selectionCount, style, visible, open, onClose, onStyle, toolLocked, onToggleToolLock, onLabel, onAction }: Props) {
  const hasText = selectionCount === 1 && Boolean(element) && !["line", "arrow", "freehand"].includes(element!.kind);
  const hasFill = !element || !["line", "arrow", "freehand", "text"].includes(element.kind);
  const heading = selectionCount > 1 ? `${selectionCount} selected` : element ? element.kind[0].toUpperCase() + element.kind.slice(1) : "New shapes";
  return (
    <aside className={`inspector contextual-panel${visible ? " is-visible" : ""}${open ? " is-open" : ""}`} aria-label="Style controls">
      <header className="panel-heading inspector-heading"><div><span className="eyebrow">STYLE</span><h2>{heading}</h2></div><button className="icon-button mobile-only" onClick={onClose} aria-label="Close properties"><PanelRightClose size={17}/></button></header>
      <div className="inspector-scroll">
        {!element && visible && <section className="property-section tool-preference"><h3>Drawing</h3><button type="button" className={`tool-lock-action${toolLocked ? " is-active" : ""}`} onClick={onToggleToolLock} aria-pressed={toolLocked} title="Keep the current tool selected after each mark"><span>{toolLocked ? "Keep drawing" : "Return to select"}</span><small>{toolLocked ? "This tool stays selected" : "Choose this tool again for another mark"}</small></button></section>}
        {hasText && <label className="field"><span>Label</span><textarea rows={2} value={element?.label ?? ""} onChange={(event) => onLabel(event.target.value)} placeholder="Add a label"/></label>}
        <section className="property-section"><h3>Stroke</h3><div className="swatch-row">{STROKES.map((color) => <Swatch key={color} color={color} active={style.stroke === color} onClick={() => onStyle({ stroke: color })}/>)}</div></section>
        {hasFill && <section className="property-section"><h3>Background</h3><div className="swatch-row">{FILLS.map((color) => <Swatch key={color} color={color} active={style.fill === color} onClick={() => onStyle({ fill: color })}/>)}</div></section>}
        {hasFill && style.fill !== "transparent" && <section className="property-section"><h3>Fill</h3><div className="visual-segment fill-style">
          <Choice value="solid" current={style.fillStyle} label="Solid fill" onChoose={(fillStyle) => onStyle({ fillStyle })}><span className="fill-solid"/></Choice>
          <Choice value="hachure" current={style.fillStyle} label="Hachure fill" onChoose={(fillStyle) => onStyle({ fillStyle })}><span className="fill-hachure"/></Choice>
          <Choice value="cross-hatch" current={style.fillStyle} label="Cross-hatch fill" onChoose={(fillStyle) => onStyle({ fillStyle })}><span className="fill-cross"/></Choice>
        </div></section>}
        <section className="property-section"><h3>Stroke width</h3><div className="visual-segment line-weight">
          <Choice value={1} current={style.strokeWidth} label="Thin stroke" onChoose={(strokeWidth) => onStyle({ strokeWidth })}><Minus size={15} strokeWidth={1}/></Choice>
          <Choice value={2} current={style.strokeWidth} label="Regular stroke" onChoose={(strokeWidth) => onStyle({ strokeWidth })}><Minus size={15} strokeWidth={2}/></Choice>
          <Choice value={4} current={style.strokeWidth} label="Bold stroke" onChoose={(strokeWidth) => onStyle({ strokeWidth })}><Minus size={15} strokeWidth={4}/></Choice>
        </div></section>
        <section className="property-section"><h3>Stroke style</h3><div className="visual-segment line-style">
          {(["solid", "dashed", "dotted"] as const).map((value) => <Choice key={value} value={value} current={style.strokeStyle} label={`${value} stroke`} onChoose={(strokeStyle) => onStyle({ strokeStyle })}><span className={`line-preview ${value}`}/></Choice>)}
        </div></section>
        <section className="property-section"><h3>Sketch</h3><div className="visual-segment text-choice roughness-choice">
          <Choice value={0.45} current={style.roughness} label="Architect: precise" onChoose={(roughness) => onStyle({ roughness })}><span>A</span><small>Architect</small></Choice>
          <Choice value={1} current={style.roughness} label="Artist: natural" onChoose={(roughness) => onStyle({ roughness })}><span>A</span><small>Artist</small></Choice>
          <Choice value={1.8} current={style.roughness} label="Cartoonist: loose" onChoose={(roughness) => onStyle({ roughness })}><span>A</span><small>Loose</small></Choice>
        </div></section>
        {(element?.kind === "arrow" || !element) && <section className="property-section"><h3>Arrow end</h3><div className="visual-segment">
          <Choice value="none" current={style.arrowEnd} label="No arrow head" onChoose={(arrowEnd) => onStyle({ arrowEnd })}><Minus size={17}/></Choice>
          <Choice value="arrow" current={style.arrowEnd} label="Open arrow head" onChoose={(arrowEnd) => onStyle({ arrowEnd })}><ArrowRight size={17}/></Choice>
          <Choice value="triangle" current={style.arrowEnd} label="Triangle arrow head" onChoose={(arrowEnd) => onStyle({ arrowEnd })}><span className="triangle-end">▶</span></Choice>
        </div></section>}
        {(hasText || !element) && <section className="property-section"><h3>Font</h3><div className="visual-segment text-choice font-choice">
          <Choice value="hand" current={style.fontFamily} label="Handwritten font" onChoose={(fontFamily) => onStyle({ fontFamily })}><span className="hand">Aa</span></Choice>
          <Choice value="sans" current={style.fontFamily} label="Sans font" onChoose={(fontFamily) => onStyle({ fontFamily })}><span>Aa</span></Choice>
          <Choice value="mono" current={style.fontFamily} label="Monospace font" onChoose={(fontFamily) => onStyle({ fontFamily })}><span className="mono">Aa</span></Choice>
        </div><div className="type-controls"><select aria-label="Font size" value={style.fontSize} onChange={(event) => onStyle({ fontSize: Number(event.target.value) })}><option value="14">14</option><option value="18">18</option><option value="24">24</option><option value="32">32</option></select><div className="segmented"><button className={style.textAlign === "left" ? "active" : ""} onClick={() => onStyle({ textAlign: "left" })} aria-label="Align left"><AlignLeft size={16}/></button><button className={style.textAlign === "center" ? "active" : ""} onClick={() => onStyle({ textAlign: "center" })} aria-label="Align center"><AlignCenter size={16}/></button><button className={style.textAlign === "right" ? "active" : ""} onClick={() => onStyle({ textAlign: "right" })} aria-label="Align right"><AlignRight size={16}/></button></div></div></section>}
        <label className="range-field"><span><b>Opacity</b><output>{Math.round(style.opacity * 100)}%</output></span><input type="range" min="10" max="100" value={style.opacity * 100} onChange={(event) => onStyle({ opacity: Number(event.target.value) / 100 })}/></label>
        {selectionCount > 0 && <section className="property-section"><h3>Arrange</h3><div className="action-grid"><button onClick={() => onAction("forward")}><ArrowUp size={15}/>Forward</button><button onClick={() => onAction("backward")}><ArrowDown size={15}/>Backward</button><button onClick={() => onAction("duplicate")}><Copy size={15}/>Duplicate</button><button className="danger" onClick={() => onAction("delete")}><Trash2 size={15}/>Delete</button></div></section>}
      </div>
    </aside>
  );
}

export const Inspector = memo(InspectorBase);
