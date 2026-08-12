import { memo, useMemo, useState } from "react";
import { Search, Sparkles, X } from "lucide-react";
import { elementsBounds } from "@/core/editor/model";
import { libraryPreset } from "@/core/editor/templates";
import { SceneElementView } from "./SceneElementView";

export interface LibraryItem {
  key: string;
  label: string;
  category: "Scenes" | "Essentials" | "Flowchart" | "Architecture" | "Product / UI";
  fill: string;
}

export const LIBRARY_ITEMS: LibraryItem[] = [
  { key: "client-pipeline", label: "Client pipeline", category: "Scenes", fill: "#e9edff" },
  { key: "service-cluster", label: "Service cluster", category: "Scenes", fill: "#fff0ed" },
  { key: "queue-pipeline", label: "Queue pipeline", category: "Scenes", fill: "#f1f7dd" },
  { key: "cloud-boundary", label: "Cloud boundary", category: "Scenes", fill: "#e9edff" },
  { key: "user-journey", label: "User journey", category: "Scenes", fill: "#fff0ed" },
  { key: "callout", label: "Callout", category: "Scenes", fill: "#fff2a8" },
  { key: "user", label: "Person", category: "Essentials", fill: "#e9edff" },
  { key: "document", label: "Document", category: "Essentials", fill: "#f4efe5" },
  { key: "image", label: "Image", category: "Essentials", fill: "#fff0ed" },
  { key: "message", label: "Message", category: "Essentials", fill: "#f1f7dd" },
  { key: "process", label: "Process", category: "Flowchart", fill: "#e9edff" },
  { key: "decision", label: "Decision", category: "Flowchart", fill: "#fff0ed" },
  { key: "data", label: "Data", category: "Flowchart", fill: "#f1f7dd" },
  { key: "database", label: "Database", category: "Architecture", fill: "#f1f7dd" },
  { key: "cloud", label: "Cloud", category: "Architecture", fill: "#e9edff" },
  { key: "server", label: "Server", category: "Architecture", fill: "#f4efe5" },
  { key: "api", label: "API", category: "Architecture", fill: "#fff0ed" },
  { key: "lock", label: "Security", category: "Architecture", fill: "#f1f7dd" },
  { key: "queue", label: "Queue", category: "Architecture", fill: "#e9edff" },
  { key: "sparkles", label: "AI service", category: "Architecture", fill: "#fff0ed" },
  { key: "browser", label: "Browser", category: "Product / UI", fill: "#e9edff" },
  { key: "mobile", label: "Mobile", category: "Product / UI", fill: "#f1f7dd" },
  { key: "dashboard", label: "Dashboard", category: "Product / UI", fill: "#f4efe5" },
  { key: "bot", label: "Assistant", category: "Product / UI", fill: "#fff0ed" },
];

function LibraryPreview({ item }: { item: LibraryItem }) {
  const elements = useMemo(() => {
    const baseSeed = [...item.key].reduce((seed, character) => (seed * 31 + character.charCodeAt(0)) % 99_991, 1);
    return libraryPreset(item.key, { x: 0, y: 0 }, item.fill).map((element, index) => ({
      ...element,
      id: `preview_${item.key}_${index}`,
      seed: (baseSeed + index * 977) % 99_991 || 1,
    }));
  }, [item.fill, item.key]);
  const bounds = elementsBounds(elements) ?? { x: -80, y: -55, width: 160, height: 110 };
  const padding = Math.max(bounds.width, bounds.height) * .08;
  return <svg className="library-preview" viewBox={`${bounds.x - padding} ${bounds.y - padding} ${bounds.width + padding * 2} ${bounds.height + padding * 2}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    {elements.map((element) => <SceneElementView key={element.id} element={element} selected={false} erasing={false} onPointerDown={() => undefined} onDoubleClick={() => undefined}/>) }
  </svg>;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onInsert: (item: LibraryItem) => void;
}

function LibraryPanelBase({ open, onClose, onInsert }: Props) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => LIBRARY_ITEMS.filter((item) => `${item.label} ${item.category}`.toLowerCase().includes(query.toLowerCase())), [query]);
  const categories = ["Scenes", "Essentials", "Flowchart", "Architecture", "Product / UI"] as const;
  return (
    <aside className={`library-panel${open ? " is-open" : ""}`} aria-hidden={!open}>
      <header className="panel-heading">
        <div><span className="eyebrow">INSERT</span><h2>Shape library</h2></div>
        <button className="icon-button" onClick={onClose} aria-label="Close library"><X size={17}/></button>
      </header>
      <label className="library-search"><Search size={15}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search presets" aria-label="Search presets"/></label>
      <div className="library-scroll">
        {categories.map((category) => {
          const items = filtered.filter((item) => item.category === category);
          if (!items.length) return null;
          return <section key={category} className="library-section"><h3>{category}</h3><div className="library-grid">
            {items.map((item) => { const compound = item.category === "Scenes"; return <button key={item.key} className={`library-item${compound ? " is-scene" : ""}`} onClick={() => onInsert(item)}><span><LibraryPreview item={item}/></span><small>{item.label}</small></button>; })}
          </div></section>;
        })}
        {!filtered.length && <div className="library-empty">No presets match “{query}”.</div>}
      </div>
      <footer className="library-tip"><Sparkles size={14}/><span>Drop a preset, then edit its label and style.</span></footer>
    </aside>
  );
}

export const LibraryPanel = memo(LibraryPanelBase);
