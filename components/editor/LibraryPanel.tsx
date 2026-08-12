import { memo, useMemo, useState } from "react";
import {
  Bot, Box, Cloud, Code2, Database, FileImage, FileText, GitBranch, Globe2, LockKeyhole,
  MessageSquare, Monitor, Search, Server, Smartphone, Sparkles, UserRound, X,
} from "lucide-react";

export interface LibraryItem {
  key: string;
  label: string;
  category: "Scenes" | "Essentials" | "Flowchart" | "Architecture" | "Product / UI";
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  fill: string;
}

export const LIBRARY_ITEMS: LibraryItem[] = [
  { key: "client-pipeline", label: "Client pipeline", category: "Scenes", icon: GitBranch, fill: "#e9edff" },
  { key: "service-cluster", label: "Service cluster", category: "Scenes", icon: Server, fill: "#fff0ed" },
  { key: "queue-pipeline", label: "Queue pipeline", category: "Scenes", icon: MessageSquare, fill: "#f1f7dd" },
  { key: "cloud-boundary", label: "Cloud boundary", category: "Scenes", icon: Cloud, fill: "#e9edff" },
  { key: "user-journey", label: "User journey", category: "Scenes", icon: UserRound, fill: "#fff0ed" },
  { key: "callout", label: "Callout", category: "Scenes", icon: MessageSquare, fill: "#fff2a8" },
  { key: "user", label: "Person", category: "Essentials", icon: UserRound, fill: "#e9edff" },
  { key: "document", label: "Document", category: "Essentials", icon: FileText, fill: "#f4efe5" },
  { key: "image", label: "Image", category: "Essentials", icon: FileImage, fill: "#fff0ed" },
  { key: "message", label: "Message", category: "Essentials", icon: MessageSquare, fill: "#f1f7dd" },
  { key: "process", label: "Process", category: "Flowchart", icon: Box, fill: "#e9edff" },
  { key: "decision", label: "Decision", category: "Flowchart", icon: GitBranch, fill: "#fff0ed" },
  { key: "data", label: "Data", category: "Flowchart", icon: Database, fill: "#f1f7dd" },
  { key: "database", label: "Database", category: "Architecture", icon: Database, fill: "#f1f7dd" },
  { key: "cloud", label: "Cloud", category: "Architecture", icon: Cloud, fill: "#e9edff" },
  { key: "server", label: "Server", category: "Architecture", icon: Server, fill: "#f4efe5" },
  { key: "api", label: "API", category: "Architecture", icon: Code2, fill: "#fff0ed" },
  { key: "lock", label: "Security", category: "Architecture", icon: LockKeyhole, fill: "#f1f7dd" },
  { key: "queue", label: "Queue", category: "Architecture", icon: MessageSquare, fill: "#e9edff" },
  { key: "sparkles", label: "AI service", category: "Architecture", icon: Sparkles, fill: "#fff0ed" },
  { key: "browser", label: "Browser", category: "Product / UI", icon: Globe2, fill: "#e9edff" },
  { key: "mobile", label: "Mobile", category: "Product / UI", icon: Smartphone, fill: "#f1f7dd" },
  { key: "dashboard", label: "Dashboard", category: "Product / UI", icon: Monitor, fill: "#f4efe5" },
  { key: "bot", label: "Assistant", category: "Product / UI", icon: Bot, fill: "#fff0ed" },
];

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
            {items.map((item) => { const Icon = item.icon; const compound = item.category === "Scenes"; return <button key={item.key} className={`library-item${compound ? " is-scene" : ""}`} onClick={() => onInsert(item)}><span style={{ background: item.fill }}>{compound ? <svg viewBox="0 0 52 36" aria-hidden="true"><rect x="2" y="8" width="13" height="18" rx="2"/><path d="M16 17h8m-3-3 3 3-3 3"/><rect x="25" y="8" width="12" height="18" rx="2"/><path d="M38 17h6m-3-3 3 3-3 3"/><rect x="45" y="8" width="5" height="18" rx="1"/></svg> : <Icon size={20} strokeWidth={1.7}/>}</span><small>{item.label}</small></button>; })}
          </div></section>;
        })}
        {!filtered.length && <div className="library-empty">No presets match “{query}”.</div>}
      </div>
      <footer className="library-tip"><Sparkles size={14}/><span>Drop a preset, then edit its label and style.</span></footer>
    </aside>
  );
}

export const LibraryPanel = memo(LibraryPanelBase);
