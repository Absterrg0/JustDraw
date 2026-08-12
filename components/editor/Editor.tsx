"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine, Box, Circle, Diamond, Download, FileJson, Focus, Hand, HelpCircle,
  ImageDown, Library, Menu, Minus, MousePointer2, Pencil, Plus, Redo2, RotateCcw, Save,
  Slash, StickyNote, Trash2, Type, Undo2, Upload, Waypoints, X,
} from "lucide-react";
import { Inspector } from "./Inspector";
import { LibraryPanel, type LibraryItem } from "./LibraryPanel";
import { SceneElementView } from "./SceneElementView";
import { commitHistory, createHistory, redoHistory, undoHistory } from "@/core/editor/history";
import {
  DEFAULT_STYLE, STORAGE_KEY, cloneElements, constrainLine, createElement, createFreehand, createText,
  elementBounds, fitViewport, patchElement, pointInElement, screenToWorld, zoomAt,
} from "@/core/editor/model";
import { migrateLegacyDocument, parseDocument } from "@/core/editor/persistence";
import { productMapTemplate, systemFlowTemplate } from "@/core/editor/templates";
import type { ElementStyle, Point, SceneDocument, SceneElement, Tool, Viewport } from "@/core/editor/types";

const TOOLS: { id: Tool; label: string; shortcut: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }[] = [
  { id: "select", label: "Select", shortcut: "V", icon: MousePointer2 },
  { id: "hand", label: "Hand", shortcut: "H", icon: Hand },
  { id: "rectangle", label: "Rectangle", shortcut: "R", icon: Box },
  { id: "ellipse", label: "Ellipse", shortcut: "O", icon: Circle },
  { id: "diamond", label: "Diamond", shortcut: "D", icon: Diamond },
  { id: "arrow", label: "Arrow", shortcut: "A", icon: Waypoints },
  { id: "line", label: "Line", shortcut: "L", icon: Slash },
  { id: "freehand", label: "Pencil", shortcut: "P", icon: Pencil },
  { id: "text", label: "Text", shortcut: "T", icon: Type },
  { id: "note", label: "Note", shortcut: "N", icon: StickyNote },
  { id: "library", label: "Library", shortcut: "", icon: Library },
];

type Interaction =
  | { mode: "draw"; start: Point; kind: Exclude<Tool, "select" | "hand" | "library" | "text" | "note">; points?: Point[] }
  | { mode: "move"; start: Point; elementId: string; original: SceneElement[] }
  | { mode: "resize"; start: Point; elementId: string; original: SceneElement[]; handle: "nw" | "ne" | "se" | "sw" }
  | { mode: "pan"; startScreen: Point; viewport: Viewport };

type TextEditor = { id: string; value: string } | null;

function isFormTarget(target: EventTarget | null) {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || (target instanceof HTMLElement && target.isContentEditable);
}

function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function cleanFileName(value: string) {
  return value.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "untitled-board";
}

function SelectionBox({ element, onHandleDown }: { element: SceneElement; onHandleDown: (event: React.PointerEvent<SVGCircleElement>, handle: "nw" | "ne" | "se" | "sw") => void }) {
  const box = elementBounds(element);
  const canResize = !["line", "arrow", "freehand"].includes(element.kind);
  const handles = [
    ["nw", box.x, box.y], ["ne", box.x + box.width, box.y], ["se", box.x + box.width, box.y + box.height], ["sw", box.x, box.y + box.height],
  ] as const;
  return <g className="editor-overlay selection-box"><rect x={box.x - 5} y={box.y - 5} width={box.width + 10} height={box.height + 10} fill="none" stroke="#4f6df5" strokeWidth="1.5" strokeDasharray="5 4" vectorEffect="non-scaling-stroke"/>{canResize && handles.map(([handle, x, y]) => <circle key={handle} cx={x} cy={y} r="5" fill="white" stroke="#4f6df5" strokeWidth="2" vectorEffect="non-scaling-stroke" onPointerDown={(event) => onHandleDown(event, handle)}/>)}</g>;
}

export default function Editor() {
  const [history, setHistory] = useState(() => createHistory<SceneElement[]>([]));
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });
  const [title, setTitle] = useState("Untitled board");
  const [tool, setTool] = useState<Tool>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [transient, setTransient] = useState<SceneElement[] | null>(null);
  const [draft, setDraft] = useState<SceneElement | null>(null);
  const [textEditor, setTextEditor] = useState<TextEditor>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [saved, setSaved] = useState(true);
  const [ready, setReady] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [boardSize, setBoardSize] = useState({ width: 900, height: 600 });
  const interactionRef = useRef<Interaction | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const clipboardRef = useRef<SceneElement[]>([]);
  const elements = transient ?? history.present;
  const selected = useMemo(() => elements.find((element) => element.id === selectedId) ?? null, [elements, selectedId]);

  const commit = useCallback((next: SceneElement[]) => {
    setHistory((current) => commitHistory(current, next));
    setTransient(null);
    setSaved(false);
  }, []);

  const undo = useCallback(() => {
    if (!history.past.length) return;
    setSaved(false);
    setHistory(undoHistory);
  }, [history.past.length]);

  const redo = useCallback(() => {
    if (!history.future.length) return;
    setSaved(false);
    setHistory(redoHistory);
  }, [history.future.length]);

  const updateViewport = useCallback((next: React.SetStateAction<Viewport>) => {
    setSaved(false);
    setViewport(next);
  }, []);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setBoardSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(board);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const stored = parseDocument(localStorage.getItem(STORAGE_KEY));
      const migrated = stored ?? migrateLegacyDocument(localStorage.getItem("canvasData"));
      if (migrated) {
        setTitle(migrated.title);
        setHistory(createHistory(migrated.elements));
        setViewport(migrated.viewport);
        if (!stored) localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      } else if (boardRef.current) {
        setViewport({ x: boardRef.current.clientWidth / 2 - 400, y: boardRef.current.clientHeight / 2 - 280, zoom: 1 });
      }
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      const doc: SceneDocument = { version: 2, title, elements: history.present, viewport, updatedAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
      setSaved(true);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [history.present, ready, title, viewport]);

  const clientPoint = useCallback((event: { clientX: number; clientY: number }) => {
    const rect = boardRef.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  }, []);
  const eventWorld = useCallback((event: { clientX: number; clientY: number }) => screenToWorld(clientPoint(event), viewport), [clientPoint, viewport]);

  const beginText = useCallback((position: Point, kind: "text" | "note" = "text") => {
    const element = createText(position, kind);
    commit([...history.present, element]);
    setSelectedId(element.id);
    setTextEditor({ id: element.id, value: "" });
    setTool("select");
    setInspectorOpen(true);
  }, [commit, history.present]);

  const handleBoardPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.button !== 1) return;
    if ((event.target as Element).closest("button, input, textarea, select, [data-element-id], .selection-box")) return;
    const screen = clientPoint(event);
    const world = screenToWorld(screen, viewport);
    event.currentTarget.setPointerCapture(event.pointerId);
    if (tool === "hand" || spacePressed || event.button === 1) {
      interactionRef.current = { mode: "pan", startScreen: screen, viewport };
      return;
    }
    if (tool === "select") {
      const hit = [...elements].reverse().find((element) => pointInElement(world, element, 4 / viewport.zoom));
      setSelectedId(hit?.id ?? null);
      if (!hit) setInspectorOpen(false);
      return;
    }
    if (tool === "library") { setLibraryOpen(true); return; }
    if (tool === "text" || tool === "note") { beginText(world, tool); return; }
    interactionRef.current = { mode: "draw", start: world, kind: tool, ...(tool === "freehand" ? { points: [world] } : {}) };
  }, [beginText, clientPoint, elements, spacePressed, tool, viewport]);

  const handleElementPointerDown = useCallback((event: React.PointerEvent<SVGGElement>, element: SceneElement) => {
    if (tool !== "select" && !spacePressed) return;
    event.stopPropagation();
    boardRef.current?.setPointerCapture(event.pointerId);
    if (spacePressed) {
      interactionRef.current = { mode: "pan", startScreen: clientPoint(event), viewport };
      return;
    }
    setSelectedId(element.id);
    setInspectorOpen(true);
    interactionRef.current = { mode: "move", start: eventWorld(event), elementId: element.id, original: history.present };
  }, [clientPoint, eventWorld, history.present, spacePressed, tool, viewport]);

  const handleResizeDown = useCallback((event: React.PointerEvent<SVGCircleElement>, handle: "nw" | "ne" | "se" | "sw") => {
    if (!selectedId) return;
    event.stopPropagation();
    boardRef.current?.setPointerCapture(event.pointerId);
    interactionRef.current = { mode: "resize", start: eventWorld(event), elementId: selectedId, original: history.present, handle };
  }, [eventWorld, history.present, selectedId]);

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const interaction = interactionRef.current;
    if (!interaction) return;
    if (interaction.mode === "pan") {
      const screen = clientPoint(event);
      updateViewport({ ...interaction.viewport, x: interaction.viewport.x + screen.x - interaction.startScreen.x, y: interaction.viewport.y + screen.y - interaction.startScreen.y });
      return;
    }
    const world = eventWorld(event);
    if (interaction.mode === "draw") {
      if (interaction.kind === "freehand") {
        const points = interaction.points ?? [];
        if (!points.length || Math.hypot(world.x - points.at(-1)!.x, world.y - points.at(-1)!.y) > 2 / viewport.zoom) points.push(world);
        interaction.points = points;
        if (points.length > 1) setDraft(createFreehand(points));
        return;
      }
      let end = world;
      if ((interaction.kind === "line" || interaction.kind === "arrow") && event.shiftKey) end = constrainLine(interaction.start, world);
      const element = createElement(interaction.kind, interaction.start, end, DEFAULT_STYLE, { square: event.shiftKey });
      setDraft(element);
      return;
    }
    if (interaction.mode === "move") {
      const dx = world.x - interaction.start.x;
      const dy = world.y - interaction.start.y;
      setTransient(interaction.original.map((element) => element.id === interaction.elementId ? patchElement(element, { x: element.x + dx, y: element.y + dy } as Partial<SceneElement>) : element));
      return;
    }
    const original = interaction.original.find((element) => element.id === interaction.elementId);
    if (!original || original.kind === "line" || original.kind === "arrow" || original.kind === "freehand") return;
    const box = elementBounds(original);
    const opposite = {
      nw: { x: box.x + box.width, y: box.y + box.height }, ne: { x: box.x, y: box.y + box.height },
      se: { x: box.x, y: box.y }, sw: { x: box.x + box.width, y: box.y },
    }[interaction.handle];
    const next = createElement(original.kind, opposite, world, original.style, { square: event.shiftKey, label: original.label, iconKey: original.kind === "icon" ? original.iconKey : undefined });
    setTransient(interaction.original.map((element) => element.id === original.id ? { ...next, id: original.id, seed: original.seed } as SceneElement : element));
  }, [clientPoint, eventWorld, updateViewport, viewport.zoom]);

  const handlePointerUp = useCallback(() => {
    const interaction = interactionRef.current;
    if (!interaction) return;
    if (interaction.mode === "draw" && draft) {
      if (Math.abs(draft.width) > 2 || Math.abs(draft.height) > 2 || draft.kind === "freehand") {
        commit([...history.present, draft]);
        setSelectedId(draft.id);
        setInspectorOpen(true);
      }
      setDraft(null);
      if (tool !== "freehand") setTool("select");
    } else if ((interaction.mode === "move" || interaction.mode === "resize") && transient) commit(transient);
    interactionRef.current = null;
  }, [commit, draft, history.present, tool, transient]);

  const editElement = useCallback((element: SceneElement) => {
    if (["line", "arrow", "freehand"].includes(element.kind)) return;
    setTextEditor({ id: element.id, value: element.label ?? "" });
    setSelectedId(element.id);
  }, []);

  const finishText = useCallback(() => {
    if (!textEditor) return;
    const next = history.present.map((element) => element.id === textEditor.id ? patchElement(element, { label: textEditor.value } as Partial<SceneElement>) : element);
    commit(next);
    setTextEditor(null);
  }, [commit, history.present, textEditor]);

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    commit(history.present.filter((element) => element.id !== selectedId));
    setSelectedId(null);
  }, [commit, history.present, selectedId]);
  const duplicateSelected = useCallback(() => {
    const element = history.present.find((item) => item.id === selectedId);
    if (!element) return;
    const [clone] = cloneElements([element]);
    commit([...history.present, clone]);
    setSelectedId(clone.id);
  }, [commit, history.present, selectedId]);

  const insertLibrary = useCallback((item: LibraryItem) => {
    const center = screenToWorld({ x: boardSize.width / 2, y: boardSize.height / 2 }, viewport);
    const kind = item.key === "decision" ? "diamond" : item.key === "process" ? "rectangle" : "icon";
    const element = createElement(kind, { x: center.x - 80, y: center.y - 55 }, { x: center.x + 80, y: center.y + 55 }, { ...DEFAULT_STYLE, fill: item.fill, roughness: .7 }, { label: item.label, iconKey: item.key });
    commit([...history.present, element]);
    setSelectedId(element.id);
    setLibraryOpen(false);
    setInspectorOpen(true);
    setTool("select");
  }, [boardSize, commit, history.present, viewport]);

  const addTemplate = useCallback((template: "system" | "product") => {
    const center = screenToWorld({ x: boardSize.width / 2, y: boardSize.height / 2 }, viewport);
    const next = template === "system" ? systemFlowTemplate({ x: center.x - 335, y: center.y - 50 }) : productMapTemplate({ x: center.x - 330, y: center.y - 200 });
    commit([...history.present, ...next]);
    setSelectedId(next[0]?.id ?? null);
    window.requestAnimationFrame(() => updateViewport(fitViewport(next, boardSize)));
  }, [boardSize, commit, history.present, updateViewport, viewport]);

  const updateSelectedStyle = useCallback((style: Partial<ElementStyle>) => {
    if (!selectedId) return;
    commit(history.present.map((element) => element.id === selectedId ? patchElement(element, { style: { ...element.style, ...style } } as Partial<SceneElement>) : element));
  }, [commit, history.present, selectedId]);
  const updateSelectedLabel = useCallback((label: string) => {
    if (!selectedId) return;
    commit(history.present.map((element) => element.id === selectedId ? patchElement(element, { label } as Partial<SceneElement>) : element));
  }, [commit, history.present, selectedId]);
  const arrange = useCallback((action: "duplicate" | "delete" | "forward" | "backward") => {
    if (action === "duplicate") return duplicateSelected();
    if (action === "delete") return deleteSelected();
    const index = history.present.findIndex((element) => element.id === selectedId);
    if (index < 0) return;
    const target = action === "forward" ? Math.min(history.present.length - 1, index + 1) : Math.max(0, index - 1);
    if (target === index) return;
    const next = [...history.present];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  }, [commit, deleteSelected, duplicateSelected, history.present, selectedId]);

  const fit = useCallback(() => {
    updateViewport(fitViewport(history.present, boardSize));
  }, [boardSize, history.present, updateViewport]);
  const setZoom = useCallback((zoom: number) => {
    updateViewport((current) => zoomAt(current, { x: boardSize.width / 2, y: boardSize.height / 2 }, zoom));
  }, [boardSize, updateViewport]);

  const exportJson = useCallback(() => {
    const doc: SceneDocument = { version: 2, title, elements: history.present, viewport, updatedAt: new Date().toISOString() };
    downloadBlob(`${cleanFileName(title)}.justdraw.json`, new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }));
    setExportOpen(false);
  }, [history.present, title, viewport]);
  const createExportSvg = useCallback(() => {
    if (!svgRef.current) return null;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.querySelectorAll(".editor-overlay").forEach((node) => node.remove());
    const boxes = history.present.map(elementBounds);
    const minX = Math.min(...boxes.map((b) => b.x), 0) - 40;
    const minY = Math.min(...boxes.map((b) => b.y), 0) - 40;
    const maxX = Math.max(...boxes.map((b) => b.x + b.width), 800) + 40;
    const maxY = Math.max(...boxes.map((b) => b.y + b.height), 600) + 40;
    clone.setAttribute("viewBox", `${minX} ${minY} ${maxX - minX} ${maxY - minY}`);
    clone.setAttribute("width", String(maxX - minX));
    clone.setAttribute("height", String(maxY - minY));
    clone.querySelector("[data-camera]")?.setAttribute("transform", "");
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    return new XMLSerializer().serializeToString(clone);
  }, [history.present]);
  const exportSvg = useCallback(() => {
    const source = createExportSvg();
    if (source) downloadBlob(`${cleanFileName(title)}.svg`, new Blob([source], { type: "image/svg+xml" }));
    setExportOpen(false);
  }, [createExportSvg, title]);
  const exportPng = useCallback(() => {
    const source = createExportSvg();
    if (!source) return;
    const image = new Image();
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml" }));
    image.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = image.width * scale;
      canvas.height = image.height * scale;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.fillStyle = "#f7f5ef";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => blob && downloadBlob(`${cleanFileName(title)}@2x.png`, blob), "image/png");
      URL.revokeObjectURL(url);
    };
    image.src = url;
    setExportOpen(false);
  }, [createExportSvg, title]);

  const importJson = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const parsed = parseDocument(await file.text());
    if (!parsed) { window.alert("This file is not a valid JustDraw document."); return; }
    setTitle(parsed.title);
    setHistory(createHistory(parsed.elements));
    setViewport(parsed.viewport);
    setSelectedId(null);
    setSaved(false);
    event.target.value = "";
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isFormTarget(event.target)) return;
      const mod = event.metaKey || event.ctrlKey;
      if (event.code === "Space") { event.preventDefault(); setSpacePressed(true); return; }
      if (mod && event.key.toLowerCase() === "z") { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
      if (mod && event.key.toLowerCase() === "y") { event.preventDefault(); redo(); return; }
      if (mod && event.key.toLowerCase() === "c") { const item = history.present.find((element) => element.id === selectedId); if (item) clipboardRef.current = cloneElements([item], 0, 0); return; }
      if (mod && event.key.toLowerCase() === "v") { event.preventDefault(); if (clipboardRef.current.length) { const clones = cloneElements(clipboardRef.current); commit([...history.present, ...clones]); setSelectedId(clones.at(-1)?.id ?? null); } return; }
      if (mod && event.key.toLowerCase() === "d") { event.preventDefault(); duplicateSelected(); return; }
      if (mod && event.key.toLowerCase() === "a") { event.preventDefault(); if (history.present.length) setSelectedId(history.present.at(-1)!.id); return; }
      if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); deleteSelected(); return; }
      if (event.key === "+" || event.key === "=") { setZoom(viewport.zoom + .1); return; }
      if (event.key === "-") { setZoom(viewport.zoom - .1); return; }
      if (event.key === "0") { fit(); return; }
      const map: Record<string, Tool> = { v: "select", "1": "select", h: "hand", r: "rectangle", o: "ellipse", d: "diamond", a: "arrow", l: "line", p: "freehand", t: "text", n: "note" };
      const next = map[event.key.toLowerCase()];
      if (next) { setTool(next); setLibraryOpen(false); }
      if (event.key === "?") setHelpOpen(true);
    };
    const onKeyUp = (event: KeyboardEvent) => { if (event.code === "Space") setSpacePressed(false); };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => { window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); };
  }, [commit, deleteSelected, duplicateSelected, fit, history.present, redo, selectedId, setZoom, undo, viewport.zoom]);

  const textPosition = useMemo(() => {
    const element = elements.find((item) => item.id === textEditor?.id);
    if (!element) return null;
    return { left: element.x * viewport.zoom + viewport.x, top: element.y * viewport.zoom + viewport.y, width: Math.max(120, Math.abs(element.width) * viewport.zoom), height: Math.max(42, Math.abs(element.height) * viewport.zoom), fontSize: element.style.fontSize * viewport.zoom, textAlign: element.style.textAlign };
  }, [elements, textEditor?.id, viewport]);

  return (
    <main className={`editor-shell tool-${tool}${spacePressed ? " is-panning" : ""}`}>
      <header className="topbar">
        <div className="brand-lockup"><div className="brand-mark"><Pencil size={17}/></div><span>justdraw</span></div>
        <div className="title-cluster"><input value={title} onChange={(event) => { setTitle(event.target.value); setSaved(false); }} aria-label="Document title"/><span className={`save-status${saved ? " is-saved" : ""}`} aria-live="polite"><span/>{saved ? "Saved locally" : "Saving…"}</span></div>
        <div className="top-actions"><div className="undo-group"><button className="icon-button" disabled={!history.past.length} onClick={undo} aria-label="Undo" title="Undo (⌘Z)"><Undo2 size={17}/></button><button className="icon-button" disabled={!history.future.length} onClick={redo} aria-label="Redo" title="Redo (⇧⌘Z)"><Redo2 size={17}/></button></div><div className="menu-wrap"><button className="export-button" onClick={() => setExportOpen((open) => !open)}><Download size={15}/><span>Export</span></button>{exportOpen && <div className="popover export-popover"><button onClick={exportPng}><ImageDown size={16}/><span><b>PNG image</b><small>High-resolution · 2×</small></span></button><button onClick={exportSvg}><ArrowDownToLine size={16}/><span><b>SVG vector</b><small>Editable and scalable</small></span></button><button onClick={exportJson}><FileJson size={16}/><span><b>JustDraw file</b><small>Keep editing later</small></span></button></div>}</div><div className="menu-wrap"><button className="icon-button" onClick={() => setMenuOpen((open) => !open)} aria-label="Board menu"><Menu size={18}/></button>{menuOpen && <div className="popover board-menu"><button onClick={() => importRef.current?.click()}><Upload size={16}/>Import document</button><button onClick={() => { if (history.present.length && window.confirm("Clear every element? You can undo this action.")) { commit([]); setSelectedId(null); } setMenuOpen(false); }}><Trash2 size={16}/>Clear board</button><hr/><button onClick={() => { setHelpOpen(true); setMenuOpen(false); }}><HelpCircle size={16}/>Shortcuts & help</button></div>}</div></div>
      </header>

      <div className="workspace">
        <nav className="tool-rail" aria-label="Drawing tools">{TOOLS.map(({ id, label, shortcut, icon: Icon }) => <button key={id} className={tool === id || (id === "library" && libraryOpen) ? "is-active" : ""} onClick={() => { if (id === "library") { setLibraryOpen((open) => !open); setTool("library"); } else { setTool(id); setLibraryOpen(false); } }} aria-label={`${label}${shortcut ? ` (${shortcut})` : ""}`} title={`${label}${shortcut ? `  ${shortcut}` : ""}`}><Icon size={19} strokeWidth={1.8}/>{shortcut && <kbd>{shortcut}</kbd>}</button>)}</nav>
        <LibraryPanel open={libraryOpen} onClose={() => { setLibraryOpen(false); setTool("select"); }} onInsert={insertLibrary}/>
        <div
          ref={boardRef}
          className="board"
          onPointerDown={handleBoardPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={(event) => { event.preventDefault(); const screen = clientPoint(event); if (event.shiftKey) updateViewport((current) => ({ ...current, x: current.x - event.deltaY - event.deltaX })); else updateViewport((current) => zoomAt(current, screen, current.zoom * Math.exp(-event.deltaY * (event.ctrlKey || event.metaKey ? .004 : .0015)))); }}
          style={{ backgroundPosition: `${viewport.x}px ${viewport.y}px`, backgroundSize: `${24 * viewport.zoom}px ${24 * viewport.zoom}px` }}
        >
          <svg ref={svgRef} className="scene" width="100%" height="100%" data-export role="img" aria-label={`${title} drawing canvas`}>
            <defs><marker id="arrowhead" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0,0 L0,6 L9,3 z" fill="context-stroke"/></marker></defs>
            <g data-camera transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.zoom})`}>
              {elements.map((element) => <SceneElementView key={element.id} element={element} selected={element.id === selectedId} onPointerDown={handleElementPointerDown} onDoubleClick={editElement}/>)}
              {draft && <SceneElementView element={draft} selected={false} onPointerDown={() => undefined} onDoubleClick={() => undefined}/>} 
              {selected && tool === "select" && <SelectionBox element={selected} onHandleDown={handleResizeDown}/>} 
            </g>
          </svg>
          {ready && !elements.length && <div className="empty-state"><div className="empty-kicker"><span/>Blank canvas</div><h1>What are we sketching?</h1><p>Draw freely, or begin with an editable structure.</p><div className="starter-actions"><button onClick={() => setTool("freehand")}><Pencil size={17}/><span><b>Start drawing</b><small>Freehand pencil</small></span></button><button onClick={() => addTemplate("system")}><Waypoints size={17}/><span><b>System flow</b><small>Client → API → Data</small></span></button><button onClick={() => addTemplate("product")}><StickyNote size={17}/><span><b>Product map</b><small>Plan around a goal</small></span></button></div></div>}
          {textEditor && textPosition && <textarea autoFocus className="text-editor" style={textPosition} value={textEditor.value} onChange={(event) => setTextEditor({ ...textEditor, value: event.target.value })} onBlur={finishText} onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") finishText(); if (event.key === "Escape") setTextEditor(null); }} placeholder="Type something…"/>}
          <div className="zoom-controls"><button onClick={() => setZoom(viewport.zoom - .1)} aria-label="Zoom out"><Minus size={16}/></button><button className="zoom-value" onClick={() => setZoom(1)}>{Math.round(viewport.zoom * 100)}%</button><button onClick={() => setZoom(viewport.zoom + .1)} aria-label="Zoom in"><Plus size={16}/></button><span/><button onClick={fit} aria-label="Fit to content" title="Fit to content (0)"><Focus size={16}/></button></div>
          <button className="help-hint" onClick={() => setHelpOpen(true)}><span><kbd>Space</kbd> pan</span><span><kbd>?</kbd> shortcuts</span></button>
          <button className="mobile-properties" onClick={() => setInspectorOpen(true)} aria-label="Open properties"><Save size={17}/></button>
        </div>
        <Inspector element={selected} open={inspectorOpen} onClose={() => setInspectorOpen(false)} onStyle={updateSelectedStyle} onLabel={updateSelectedLabel} onAction={arrange}/>
      </div>
      <input ref={importRef} hidden type="file" accept=".json,.justdraw.json,application/json" onChange={importJson}/>
      {(libraryOpen || inspectorOpen) && <button className="drawer-scrim" onClick={() => { setLibraryOpen(false); setInspectorOpen(false); }} aria-label="Close panel"/>}
      {helpOpen && <div className="modal-backdrop" role="presentation" onMouseDown={() => setHelpOpen(false)}><section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title" onMouseDown={(event) => event.stopPropagation()}><header><div><span className="eyebrow">QUICK GUIDE</span><h2 id="help-title">Move at the speed of thought.</h2></div><button className="icon-button" onClick={() => setHelpOpen(false)} aria-label="Close help"><X size={18}/></button></header><div className="help-grid"><div><h3>Tools</h3>{[["V / 1","Select"],["H","Hand / pan"],["R O D","Basic shapes"],["A / L","Arrow / line"],["P","Pencil"],["T / N","Text / note"]].map(([keys,label]) => <p key={label}><kbd>{keys}</kbd><span>{label}</span></p>)}</div><div><h3>Workflow</h3>{[["⌘ Z","Undo"],["⇧ ⌘ Z","Redo"],["⌘ D","Duplicate"],["⌘ C / V","Copy / paste"],["Delete","Remove"],["0","Fit content"]].map(([keys,label]) => <p key={label}><kbd>{keys}</kbd><span>{label}</span></p>)}</div></div><footer><RotateCcw size={15}/><span>Your board saves locally in this browser.</span></footer></section></div>}
    </main>
  );
}
