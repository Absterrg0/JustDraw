import { memo } from "react";
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Copy, PanelRightClose, Trash2 } from "lucide-react";
import type { ElementStyle, SceneElement } from "@/core/editor/types";

const STROKES = ["#1d1d1f", "#4f6df5", "#e05b52", "#5f7d1b", "#6f706b"];
const FILLS = ["transparent", "#ffffff", "#e9edff", "#fff0ed", "#f1f7dd", "#fff2a8"];

interface Props {
  element: SceneElement | null;
  open: boolean;
  onClose: () => void;
  onStyle: (style: Partial<ElementStyle>) => void;
  onLabel: (label: string) => void;
  onAction: (action: "duplicate" | "delete" | "forward" | "backward") => void;
}

function Swatch({ color, active, onClick, transparent = false }: { color: string; active: boolean; onClick: () => void; transparent?: boolean }) {
  return <button type="button" className={`swatch${active ? " is-active" : ""}${transparent ? " transparent" : ""}`} style={transparent ? undefined : { background: color }} onClick={onClick} aria-label={transparent ? "Transparent fill" : color}/>;
}

function InspectorBase({ element, open, onClose, onStyle, onLabel, onAction }: Props) {
  if (!element) return (
    <aside className={`inspector${open ? " is-open" : ""}`}>
      <header className="panel-heading inspector-heading"><div><span className="eyebrow">STYLE</span><h2>Board</h2></div><button className="icon-button mobile-only" onClick={onClose} aria-label="Close properties"><PanelRightClose size={17}/></button></header>
      <div className="inspector-empty"><span>Nothing selected</span><p>Select an element to tune its style, label and layer position.</p><kbd>V</kbd></div>
    </aside>
  );
  const style = element.style;
  const hasText = element.kind === "text" || element.kind === "note" || element.kind === "icon" || Boolean(element.label);
  const hasFill = !["line", "arrow", "freehand", "text"].includes(element.kind);
  return (
    <aside className={`inspector${open ? " is-open" : ""}`}>
      <header className="panel-heading inspector-heading"><div><span className="eyebrow">STYLE</span><h2>{element.kind[0].toUpperCase() + element.kind.slice(1)}</h2></div><button className="icon-button mobile-only" onClick={onClose} aria-label="Close properties"><PanelRightClose size={17}/></button></header>
      <div className="inspector-scroll">
        {hasText && <label className="field"><span>Label</span><textarea rows={2} value={element.label ?? ""} onChange={(event) => onLabel(event.target.value)} placeholder="Add a label"/></label>}
        <section className="property-section"><h3>Stroke</h3><div className="swatch-row">{STROKES.map((color) => <Swatch key={color} color={color} active={style.stroke === color} onClick={() => onStyle({ stroke: color })}/>)}</div></section>
        {hasFill && <section className="property-section"><h3>Fill</h3><div className="swatch-row">{FILLS.map((color) => <Swatch key={color} color={color} active={style.fill === color} transparent={color === "transparent"} onClick={() => onStyle({ fill: color })}/>)}</div></section>}
        <section className="property-section property-pair">
          <label><span>Width</span><select value={style.strokeWidth} onChange={(event) => onStyle({ strokeWidth: Number(event.target.value) })}><option value="1">Fine</option><option value="2">Regular</option><option value="3">Bold</option><option value="5">Heavy</option></select></label>
          <label><span>Line</span><select value={style.strokeStyle} onChange={(event) => onStyle({ strokeStyle: event.target.value as ElementStyle["strokeStyle"] })}><option value="solid">Solid</option><option value="dashed">Dash</option><option value="dotted">Dot</option></select></label>
        </section>
        <label className="range-field"><span><b>Opacity</b><output>{Math.round(style.opacity * 100)}%</output></span><input type="range" min="10" max="100" value={style.opacity * 100} onChange={(event) => onStyle({ opacity: Number(event.target.value) / 100 })}/></label>
        <label className="range-field"><span><b>Roughness</b><output>{style.roughness.toFixed(1)}</output></span><input type="range" min="0" max="2" step=".1" value={style.roughness} onChange={(event) => onStyle({ roughness: Number(event.target.value) })}/></label>
        {["rectangle", "note", "icon"].includes(element.kind) && <label className="range-field"><span><b>Corners</b><output>{style.corner}px</output></span><input type="range" min="0" max="24" value={style.corner} onChange={(event) => onStyle({ corner: Number(event.target.value) })}/></label>}
        {hasText && <section className="property-section"><h3>Typography</h3><div className="type-controls"><select value={style.fontSize} onChange={(event) => onStyle({ fontSize: Number(event.target.value) })}><option value="14">14</option><option value="16">16</option><option value="18">18</option><option value="24">24</option><option value="32">32</option></select><div className="segmented"><button className={style.textAlign === "left" ? "active" : ""} onClick={() => onStyle({ textAlign: "left" })} aria-label="Align left"><AlignLeft size={16}/></button><button className={style.textAlign === "center" ? "active" : ""} onClick={() => onStyle({ textAlign: "center" })} aria-label="Align center"><AlignCenter size={16}/></button><button className={style.textAlign === "right" ? "active" : ""} onClick={() => onStyle({ textAlign: "right" })} aria-label="Align right"><AlignRight size={16}/></button></div></div></section>}
        <section className="property-section"><h3>Arrange</h3><div className="action-grid"><button onClick={() => onAction("forward")}><ArrowUp size={15}/>Forward</button><button onClick={() => onAction("backward")}><ArrowDown size={15}/>Backward</button><button onClick={() => onAction("duplicate")}><Copy size={15}/>Duplicate</button><button className="danger" onClick={() => onAction("delete")}><Trash2 size={15}/>Delete</button></div></section>
      </div>
    </aside>
  );
}

export const Inspector = memo(InspectorBase);
