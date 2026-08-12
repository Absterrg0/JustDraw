"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine, Box, Check, Circle, Copy, Diamond, Download, Eraser, FileJson, Focus, Grid2X2,
  Hand, HelpCircle, ImageDown, Library, Menu, Minus, MoreHorizontal, MousePointer2, Pencil,
  Plus, Redo2, RotateCcw, SlidersHorizontal, Slash, StickyNote, Trash2, Type, Undo2, Upload, Waypoints, X,
} from "lucide-react";
import { Inspector } from "./Inspector";
import { LibraryPanel, type LibraryItem } from "./LibraryPanel";
import { SceneElementView } from "./SceneElementView";
import { BrandLockup } from "@/components/brand/JustDrawBrand";
import { commitHistory, createHistory, redoHistory, undoHistory } from "@/core/editor/history";
import {
  DEFAULT_STYLE, STORAGE_KEY, cloneElements, constrainLine, createElement, createFreehand, createText,
  elementBounds, elementIntersectsBox, elementsBounds, fitViewport, normalizeBounds, patchElement,
  pointInElement, screenToWorld, zoomAt,
} from "@/core/editor/model";
import { migrateLegacyDocument, parseDocument } from "@/core/editor/persistence";
import { libraryPreset } from "@/core/editor/templates";
import { isHelpShortcut, shortcutForTool, TOOL_SHORTCUTS, toolForShortcut, type ToolShortcut } from "@/core/editor/shortcuts";
import type { ElementStyle, Point, SceneDocument, SceneElement, Tool, Viewport } from "@/core/editor/types";

const TOOL_ICONS: Record<Tool, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  select: MousePointer2, hand: Hand, rectangle: Box, ellipse: Circle, diamond: Diamond, arrow: Waypoints,
  line: Slash, freehand: Pencil, text: Type, note: StickyNote, eraser: Eraser, library: Library,
};
type ToolbarTool = ToolShortcut | { id: "library"; label: string; group: "insert" };
const LIBRARY_TOOL: ToolbarTool = { id: "library", label: "Library", group: "insert" };
const TOOLBAR_TOOLS: readonly ToolbarTool[] = [...TOOL_SHORTCUTS, LIBRARY_TOOL];

const MOBILE_TOOL_LABELS: Partial<Record<Tool, string>> = {
  rectangle: "Box",
  freehand: "Draw",
};

type DrawTool = Exclude<Tool, "select" | "hand" | "library" | "text" | "note" | "eraser">;
type Handle = "nw" | "ne" | "se" | "sw";
type Interaction =
  | { mode: "draw"; start: Point; kind: DrawTool; points?: Point[]; seed: number; style: ElementStyle; pointerType: string }
  | { mode: "move"; start: Point; ids: string[]; original: SceneElement[] }
  | { mode: "resize"; start: Point; elementId: string; original: SceneElement[]; handle: Handle }
  | { mode: "endpoint"; elementId: string; end: "start" | "end"; original: SceneElement[] }
  | { mode: "pan"; startScreen: Point; viewport: Viewport }
  | { mode: "marquee"; start: Point; current: Point; append: boolean }
  | { mode: "erase"; original: SceneElement[]; ids: Set<string> };

type TextEditor = { id: string; value: string; isNew?: boolean } | null;
const UI_PREF_KEY = "justdraw.ui.v1";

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

function SelectionOverlay({ elements, single, onHandleDown, onEndpointDown }: { elements: SceneElement[]; single: SceneElement | null; onHandleDown: (event: React.PointerEvent<SVGCircleElement>, handle: Handle) => void; onEndpointDown: (event: React.PointerEvent<SVGCircleElement>, end: "start" | "end") => void }) {
  const box = elementsBounds(elements);
  if (!box) return null;
  const canResize = elements.length === 1 && single && !["line", "arrow", "freehand"].includes(single.kind);
  const isLinear = elements.length === 1 && single && (single.kind === "line" || single.kind === "arrow");
  const handles = [["nw", box.x, box.y], ["ne", box.x + box.width, box.y], ["se", box.x + box.width, box.y + box.height], ["sw", box.x, box.y + box.height]] as const;
  return <g className="editor-overlay selection-box">
    <rect x={box.x - 6} y={box.y - 6} width={box.width + 12} height={box.height + 12} fill="none" stroke="#4f6df5" strokeWidth="1.5" strokeDasharray={elements.length > 1 ? "7 4" : "5 4"} vectorEffect="non-scaling-stroke"/>
    {canResize && handles.map(([handle, x, y]) => <circle key={handle} cx={x} cy={y} r="5.5" fill="white" stroke="#4f6df5" strokeWidth="2" vectorEffect="non-scaling-stroke" onPointerDown={(event) => onHandleDown(event, handle)}/>)}
    {isLinear && <><circle cx={single.x} cy={single.y} r="6" fill="white" stroke="#4f6df5" strokeWidth="2" vectorEffect="non-scaling-stroke" onPointerDown={(event) => onEndpointDown(event, "start")}/><circle cx={single.x + single.width} cy={single.y + single.height} r="6" fill="white" stroke="#4f6df5" strokeWidth="2" vectorEffect="non-scaling-stroke" onPointerDown={(event) => onEndpointDown(event, "end")}/></>}
  </g>;
}

export default function Editor() {
  const [history, setHistory] = useState(() => createHistory<SceneElement[]>([]));
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });
  const [title, setTitle] = useState("Untitled board");
  const [tool, setTool] = useState<Tool>("select");
  const [toolLocked, setToolLocked] = useState(false);
  const [currentStyle, setCurrentStyle] = useState<ElementStyle>({ ...DEFAULT_STYLE });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [transient, setTransient] = useState<SceneElement[] | null>(null);
  const [draft, setDraft] = useState<SceneElement | null>(null);
  const [marquee, setMarquee] = useState<{ start: Point; current: Point } | null>(null);
  const [eraseIds, setEraseIds] = useState<string[]>([]);
  const [textEditor, setTextEditor] = useState<TextEditor>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toolCoach, setToolCoach] = useState<ToolShortcut | null>(null);
  const [showDots, setShowDots] = useState(false);
  const [saved, setSaved] = useState(true);
  const [ready, setReady] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [boardSize, setBoardSize] = useState({ width: 900, height: 600 });
  const interactionRef = useRef<Interaction | null>(null);
  // React state updates from a toolbar click are intentionally asynchronous. Keeping the
  // active tool in a ref makes a fast follow-up canvas tap use the tool the person chose.
  const toolRef = useRef<Tool>("select");
  const boardRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const clipboardRef = useRef<SceneElement[]>([]);
  const toolCoachTimer = useRef<number | null>(null);
  const elements = transient ?? history.present;
  const sceneViewRef = useRef({ elements: history.present, viewport });
  const selectedElements = useMemo(() => elements.filter((element) => selectedIds.includes(element.id)), [elements, selectedIds]);
  const selected = selectedElements.length === 1 ? selectedElements[0] : null;
  // A chosen tool changes the cursor and drawing mode only. Style controls are
  // reserved for something the person has actually selected or just created.
  const stylePanelVisible = selectedElements.length > 0;
  const inspectorStyle = selected?.style ?? selectedElements[0]?.style ?? currentStyle;

  useEffect(() => {
    sceneViewRef.current = { elements: history.present, viewport };
  }, [history.present, viewport]);

  const commit = useCallback((next: SceneElement[]) => {
    setHistory((current) => commitHistory(current, next));
    setTransient(null);
    setSaved(false);
  }, []);
  const undo = useCallback(() => { setHistory((current) => current.past.length ? undoHistory(current) : current); setSaved(false); }, []);
  const redo = useCallback(() => { setHistory((current) => current.future.length ? redoHistory(current) : current); setSaved(false); }, []);
  const updateViewport = useCallback((next: React.SetStateAction<Viewport>) => { setSaved(false); setViewport(next); }, []);

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const observer = new ResizeObserver(([entry]) => { if (entry) setBoardSize({ width: entry.contentRect.width, height: entry.contentRect.height }); });
    observer.observe(board);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const current = sceneViewRef.current;
    const bounds = elementsBounds(current.elements);
    if (!bounds) return;
    const left = bounds.x * current.viewport.zoom + current.viewport.x;
    const top = bounds.y * current.viewport.zoom + current.viewport.y;
    const right = (bounds.x + bounds.width) * current.viewport.zoom + current.viewport.x;
    const bottom = (bounds.y + bounds.height) * current.viewport.zoom + current.viewport.y;
    const margin = 44;
    const outside = right < margin || left > boardSize.width - margin || bottom < margin || top > boardSize.height - margin;
    if (outside) setViewport(fitViewport(current.elements, boardSize));
  }, [boardSize, ready]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const stored = parseDocument(localStorage.getItem(STORAGE_KEY));
      const migrated = stored ?? migrateLegacyDocument(localStorage.getItem("canvasData"));
      if (migrated) {
        setTitle(migrated.title); setHistory(createHistory(migrated.elements)); setViewport(migrated.viewport);
        if (!stored) localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      } else if (boardRef.current) setViewport({ x: boardRef.current.clientWidth / 2 - 400, y: boardRef.current.clientHeight / 2 - 280, zoom: 1 });
      try { setShowDots(Boolean(JSON.parse(localStorage.getItem(UI_PREF_KEY) ?? "{}").showDots)); } catch { /* use clean paper */ }
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      const doc: SceneDocument = { version: 2, title, elements: history.present, viewport, updatedAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
      localStorage.setItem(UI_PREF_KEY, JSON.stringify({ version: 1, showDots }));
      setSaved(true);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [history.present, ready, showDots, title, viewport]);

  const dismissToolCoach = useCallback(() => {
    if (toolCoachTimer.current) window.clearTimeout(toolCoachTimer.current);
    toolCoachTimer.current = null;
    setToolCoach(null);
  }, []);

  const showToolCoach = useCallback((next: Tool) => {
    const shortcut = shortcutForTool(next);
    if (!shortcut) return dismissToolCoach();
    if (toolCoachTimer.current) window.clearTimeout(toolCoachTimer.current);
    setToolCoach(shortcut);
    toolCoachTimer.current = window.setTimeout(() => {
      setToolCoach(null);
      toolCoachTimer.current = null;
    }, 4200);
  }, [dismissToolCoach]);

  useEffect(() => () => {
    if (toolCoachTimer.current) window.clearTimeout(toolCoachTimer.current);
  }, []);

  const clientPoint = useCallback((event: { clientX: number; clientY: number }) => {
    const rect = boardRef.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  }, []);
  const eventWorld = useCallback((event: { clientX: number; clientY: number }) => screenToWorld(clientPoint(event), viewport), [clientPoint, viewport]);

  const chooseTool = useCallback((next: Tool) => {
    setHasInteracted(true);
    toolRef.current = next;
    setSelectedIds([]);
    setInspectorOpen(false);
    if (next === "library") { setLibraryOpen((open) => !open); setTool("library"); }
    else { setTool(next); setLibraryOpen(false); }
    setMenuOpen(false);
    setMobileToolsOpen(false);
    showToolCoach(next);
  }, [showToolCoach]);

  const toggleToolLock = useCallback(() => {
    setHasInteracted(true);
    setToolLocked((value) => !value);
  }, []);

  const beginText = useCallback((position: Point, kind: "text" | "note" = "text") => {
    const element = createText(position, kind, currentStyle);
    commit([...history.present, element]);
    setSelectedIds([element.id]);
    setTextEditor({ id: element.id, value: "", isNew: true });
    if (!toolLocked) { toolRef.current = "select"; setTool("select"); }
    setInspectorOpen(true);
  }, [commit, currentStyle, history.present, toolLocked]);

  const beginErase = useCallback((pointerId: number, point: Point, initial?: SceneElement) => {
    boardRef.current?.setPointerCapture(pointerId);
    const hit = initial ?? [...history.present].reverse().find((element) => pointInElement(point, element, 8 / viewport.zoom));
    const ids = new Set(hit ? [hit.id] : []);
    interactionRef.current = { mode: "erase", original: history.present, ids };
    setEraseIds([...ids]);
  }, [history.present, viewport.zoom]);

  const handleBoardPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.button !== 1) return;
    if ((event.target as Element).closest("button, input, textarea, select, .selection-box")) return;
    setHasInteracted(true);
    dismissToolCoach();
    const screen = clientPoint(event); const world = screenToWorld(screen, viewport);
    event.currentTarget.setPointerCapture(event.pointerId);
    const activeTool = toolRef.current;
    if (activeTool === "hand" || spacePressed || event.button === 1) { interactionRef.current = { mode: "pan", startScreen: screen, viewport }; return; }
    if (activeTool === "eraser") { beginErase(event.pointerId, world); return; }
    if (activeTool === "select") {
      interactionRef.current = { mode: "marquee", start: world, current: world, append: event.shiftKey };
      setMarquee({ start: world, current: world });
      if (!event.shiftKey) setSelectedIds([]);
      setInspectorOpen(false);
      return;
    }
    if (activeTool === "library") { setLibraryOpen(true); return; }
    if (activeTool === "text" || activeTool === "note") { beginText(world, activeTool); return; }
    interactionRef.current = { mode: "draw", start: world, kind: activeTool, points: activeTool === "freehand" ? [{ ...world, pressure: event.pointerType === "pen" ? event.pressure : undefined }] : undefined, seed: Math.floor(Math.random() * 100_000), style: { ...currentStyle }, pointerType: event.pointerType };
  }, [beginErase, beginText, clientPoint, currentStyle, dismissToolCoach, spacePressed, viewport]);

  const handleElementPointerDown = useCallback((event: React.PointerEvent<SVGGElement>, element: SceneElement) => {
    setHasInteracted(true);
    dismissToolCoach();
    if (spacePressed) { event.stopPropagation(); boardRef.current?.setPointerCapture(event.pointerId); interactionRef.current = { mode: "pan", startScreen: clientPoint(event), viewport }; return; }
    if (tool === "eraser") { event.stopPropagation(); beginErase(event.pointerId, eventWorld(event), element); return; }
    if (tool !== "select") return;
    event.stopPropagation(); boardRef.current?.setPointerCapture(event.pointerId);
    if (event.shiftKey) { setSelectedIds((ids) => ids.includes(element.id) ? ids.filter((id) => id !== element.id) : [...ids, element.id]); return; }
    const ids = selectedIds.includes(element.id) ? selectedIds : [element.id];
    setSelectedIds(ids); setInspectorOpen(true);
    interactionRef.current = { mode: "move", start: eventWorld(event), ids, original: history.present };
  }, [beginErase, clientPoint, dismissToolCoach, eventWorld, history.present, selectedIds, spacePressed, tool, viewport]);

  const handleResizeDown = useCallback((event: React.PointerEvent<SVGCircleElement>, handle: Handle) => {
    if (!selected) return; event.stopPropagation(); boardRef.current?.setPointerCapture(event.pointerId);
    interactionRef.current = { mode: "resize", start: eventWorld(event), elementId: selected.id, original: history.present, handle };
  }, [eventWorld, history.present, selected]);
  const handleEndpointDown = useCallback((event: React.PointerEvent<SVGCircleElement>, end: "start" | "end") => {
    if (!selected || (selected.kind !== "line" && selected.kind !== "arrow")) return; event.stopPropagation(); boardRef.current?.setPointerCapture(event.pointerId);
    interactionRef.current = { mode: "endpoint", elementId: selected.id, end, original: history.present };
  }, [history.present, selected]);

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const interaction = interactionRef.current; if (!interaction) return;
    if (interaction.mode === "pan") { const screen = clientPoint(event); updateViewport({ ...interaction.viewport, x: interaction.viewport.x + screen.x - interaction.startScreen.x, y: interaction.viewport.y + screen.y - interaction.startScreen.y }); return; }
    const world = eventWorld(event);
    if (interaction.mode === "erase") {
      const hit = [...interaction.original].reverse().find((element) => pointInElement(world, element, 10 / viewport.zoom));
      if (hit && !interaction.ids.has(hit.id)) { interaction.ids.add(hit.id); setEraseIds([...interaction.ids]); }
      return;
    }
    if (interaction.mode === "marquee") {
      interaction.current = world; setMarquee({ start: interaction.start, current: world });
      const box = normalizeBounds(interaction.start, world);
      const hits = history.present.filter((element) => elementIntersectsBox(element, box)).map((element) => element.id);
      setSelectedIds(interaction.append ? [...new Set([...selectedIds, ...hits])] : hits);
      return;
    }
    if (interaction.mode === "draw") {
      if (interaction.kind === "freehand") {
        const native = event.nativeEvent as PointerEvent;
        const samples = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [native];
        const points = interaction.points ?? [];
        for (const sample of samples) {
          const point = screenToWorld(clientPoint(sample), viewport);
          const next = { ...point, ...(interaction.pointerType === "pen" ? { pressure: sample.pressure } : {}) };
          if (!points.length || Math.hypot(next.x - points.at(-1)!.x, next.y - points.at(-1)!.y) > 0.7 / viewport.zoom) points.push(next);
        }
        interaction.points = points;
        if (points.length > 1) { const element = createFreehand(points, interaction.style); element.seed = interaction.seed; setDraft(element); }
        return;
      }
      let end = world; if ((interaction.kind === "line" || interaction.kind === "arrow") && event.shiftKey) end = constrainLine(interaction.start, world);
      const element = createElement(interaction.kind, interaction.start, end, interaction.style, { square: event.shiftKey }); element.seed = interaction.seed; setDraft(element); return;
    }
    if (interaction.mode === "move") {
      const dx = world.x - interaction.start.x; const dy = world.y - interaction.start.y;
      setTransient(interaction.original.map((element) => interaction.ids.includes(element.id) ? patchElement(element, { x: element.x + dx, y: element.y + dy } as Partial<SceneElement>) : element)); return;
    }
    if (interaction.mode === "endpoint") {
      const original = interaction.original.find((element) => element.id === interaction.elementId); if (!original || (original.kind !== "line" && original.kind !== "arrow")) return;
      let next: SceneElement;
      if (interaction.end === "end") next = patchElement(original, { width: world.x - original.x, height: world.y - original.y } as Partial<SceneElement>);
      else { const end = { x: original.x + original.width, y: original.y + original.height }; next = patchElement(original, { x: world.x, y: world.y, width: end.x - world.x, height: end.y - world.y } as Partial<SceneElement>); }
      setTransient(interaction.original.map((element) => element.id === original.id ? next : element)); return;
    }
    const original = interaction.original.find((element) => element.id === interaction.elementId);
    if (!original || original.kind === "line" || original.kind === "arrow" || original.kind === "freehand") return;
    const box = elementBounds(original);
    const opposite = { nw: { x: box.x + box.width, y: box.y + box.height }, ne: { x: box.x, y: box.y + box.height }, se: { x: box.x, y: box.y }, sw: { x: box.x + box.width, y: box.y } }[interaction.handle];
    const next = createElement(original.kind, opposite, world, original.style, { square: event.shiftKey, label: original.label, iconKey: original.kind === "icon" ? original.iconKey : undefined });
    setTransient(interaction.original.map((element) => element.id === original.id ? { ...next, id: original.id, seed: original.seed } as SceneElement : element));
  }, [clientPoint, eventWorld, history.present, selectedIds, updateViewport, viewport]);

  const handlePointerUp = useCallback(() => {
    const interaction = interactionRef.current; if (!interaction) return;
    if (interaction.mode === "draw") {
      let finished = draft;
      if (interaction.kind === "freehand" && !finished && interaction.points?.length) { finished = createFreehand([...interaction.points, { ...interaction.points[0], x: interaction.points[0].x + 0.01 }], interaction.style); finished.seed = interaction.seed; }
      if (finished && (Math.abs(finished.width) > 2 || Math.abs(finished.height) > 2 || finished.kind === "freehand")) { commit([...history.present, finished]); setSelectedIds([finished.id]); setInspectorOpen(true); }
      setDraft(null); if (interaction.kind !== "freehand" && !toolLocked) { toolRef.current = "select"; setTool("select"); }
    } else if (["move", "resize", "endpoint"].includes(interaction.mode) && transient) commit(transient);
    else if (interaction.mode === "erase" && interaction.ids.size) { commit(interaction.original.filter((element) => !interaction.ids.has(element.id))); setSelectedIds((ids) => ids.filter((id) => !interaction.ids.has(id))); }
    setMarquee(null); setEraseIds([]); interactionRef.current = null;
  }, [commit, draft, history.present, toolLocked, transient]);

  const editElement = useCallback((element: SceneElement) => { if (["line", "arrow", "freehand"].includes(element.kind)) return; setTextEditor({ id: element.id, value: element.label ?? "" }); setSelectedIds([element.id]); }, []);
  const finishText = useCallback(() => {
    if (!textEditor) return;
    const value = textEditor.value.trimEnd();
    if (!value && textEditor.isNew) { commit(history.present.filter((element) => element.id !== textEditor.id)); setSelectedIds([]); }
    else commit(history.present.map((element) => element.id === textEditor.id ? patchElement(element, { label: value } as Partial<SceneElement>) : element));
    setTextEditor(null);
  }, [commit, history.present, textEditor]);

  const deleteSelected = useCallback(() => { if (!selectedIds.length) return; commit(history.present.filter((element) => !selectedIds.includes(element.id))); setSelectedIds([]); }, [commit, history.present, selectedIds]);
  const duplicateSelected = useCallback(() => { const items = history.present.filter((element) => selectedIds.includes(element.id)); if (!items.length) return; const clones = cloneElements(items); commit([...history.present, ...clones]); setSelectedIds(clones.map((element) => element.id)); }, [commit, history.present, selectedIds]);

  const insertLibrary = useCallback((item: LibraryItem) => {
    const center = screenToWorld({ x: boardSize.width / 2, y: boardSize.height / 2 }, viewport);
    const next = libraryPreset(item.key, center, item.fill);
    commit([...history.present, ...next]); setSelectedIds(next.map((element) => element.id)); setLibraryOpen(false); setInspectorOpen(true); toolRef.current = "select"; setTool("select");
  }, [boardSize, commit, history.present, viewport]);
  const updateStyle = useCallback((patch: Partial<ElementStyle>) => {
    if (selectedIds.length) commit(history.present.map((element) => selectedIds.includes(element.id) ? patchElement(element, { style: { ...element.style, ...patch } } as Partial<SceneElement>) : element));
    else setCurrentStyle((style) => ({ ...style, ...patch }));
  }, [commit, history.present, selectedIds]);
  const updateSelectedLabel = useCallback((label: string) => { if (!selected) return; setHistory((current) => ({ ...current, present: current.present.map((element) => element.id === selected.id ? patchElement(element, { label } as Partial<SceneElement>) : element) })); setSaved(false); }, [selected]);
  const arrange = useCallback((action: "duplicate" | "delete" | "forward" | "backward") => {
    if (action === "duplicate") return duplicateSelected(); if (action === "delete") return deleteSelected(); if (!selectedIds.length) return;
    const chosen = history.present.filter((element) => selectedIds.includes(element.id)); const rest = history.present.filter((element) => !selectedIds.includes(element.id));
    commit(action === "forward" ? [...rest, ...chosen] : [...chosen, ...rest]);
  }, [commit, deleteSelected, duplicateSelected, history.present, selectedIds]);

  const fit = useCallback(() => updateViewport(fitViewport(history.present, boardSize)), [boardSize, history.present, updateViewport]);
  const setZoom = useCallback((zoom: number) => updateViewport((current) => zoomAt(current, { x: boardSize.width / 2, y: boardSize.height / 2 }, zoom)), [boardSize, updateViewport]);
  const exportJson = useCallback(() => { const doc: SceneDocument = { version: 2, title, elements: history.present, viewport, updatedAt: new Date().toISOString() }; downloadBlob(`${cleanFileName(title)}.justdraw.json`, new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" })); setExportOpen(false); }, [history.present, title, viewport]);
  const createExportSvg = useCallback(() => {
    if (!svgRef.current) return null; const clone = svgRef.current.cloneNode(true) as SVGSVGElement; clone.querySelectorAll(".editor-overlay").forEach((node) => node.remove());
    const boxes = history.present.map(elementBounds); const minX = Math.min(...boxes.map((b) => b.x), 0) - 40; const minY = Math.min(...boxes.map((b) => b.y), 0) - 40; const maxX = Math.max(...boxes.map((b) => b.x + b.width), 800) + 40; const maxY = Math.max(...boxes.map((b) => b.y + b.height), 600) + 40;
    clone.setAttribute("viewBox", `${minX} ${minY} ${maxX - minX} ${maxY - minY}`); clone.setAttribute("width", String(maxX - minX)); clone.setAttribute("height", String(maxY - minY)); clone.querySelector("[data-camera]")?.setAttribute("transform", ""); clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.querySelectorAll("text").forEach((node) => {
      const family = node.getAttribute("font-family") ?? "";
      if (family.includes("--font-hand")) node.setAttribute("font-family", "'Patrick Hand', 'Segoe Print', 'Bradley Hand', cursive");
      else if (family.includes("--font-geist-mono")) node.setAttribute("font-family", "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace");
      else node.setAttribute("font-family", "Arial, Helvetica, sans-serif");
    });
    return new XMLSerializer().serializeToString(clone);
  }, [history.present]);
  const exportSvg = useCallback(() => { const source = createExportSvg(); if (source) downloadBlob(`${cleanFileName(title)}.svg`, new Blob([source], { type: "image/svg+xml" })); setExportOpen(false); }, [createExportSvg, title]);
  const exportPng = useCallback(() => { const source = createExportSvg(); if (!source) return; const image = new Image(); const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml" })); image.onload = () => { const scale = 2; const canvas = document.createElement("canvas"); canvas.width = image.width * scale; canvas.height = image.height * scale; const context = canvas.getContext("2d"); if (!context) return; context.fillStyle = "#faf9f6"; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height); canvas.toBlob((blob) => blob && downloadBlob(`${cleanFileName(title)}@2x.png`, blob), "image/png"); URL.revokeObjectURL(url); }; image.src = url; setExportOpen(false); }, [createExportSvg, title]);
  const importJson = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; if (!file) return; const parsed = parseDocument(await file.text()); if (!parsed) { window.alert("This file is not a valid JustDraw document."); return; } setTitle(parsed.title); setHistory(createHistory(parsed.elements)); setViewport(parsed.viewport); setSelectedIds([]); setSaved(false); event.target.value = ""; }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || isFormTarget(event.target)) return; const mod = event.metaKey || event.ctrlKey;
      setHasInteracted(true);
      if (event.code === "Space") { event.preventDefault(); setSpacePressed(true); return; }
      if (event.key === "Escape") { setDraft(null); setMarquee(null); setEraseIds([]); interactionRef.current = null; if (textEditor?.isNew) { commit(history.present.filter((element) => element.id !== textEditor.id)); setTextEditor(null); } else if (textEditor) setTextEditor(null); else if (libraryOpen || inspectorOpen || menuOpen || mobileToolsOpen || exportOpen || helpOpen) { setLibraryOpen(false); setInspectorOpen(false); setMenuOpen(false); setMobileToolsOpen(false); setExportOpen(false); setHelpOpen(false); } else setSelectedIds([]); return; }
      if (mod && event.key.toLowerCase() === "z") { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
      if (mod && event.key.toLowerCase() === "y") { event.preventDefault(); redo(); return; }
      if (mod && event.key.toLowerCase() === "c") { const items = history.present.filter((element) => selectedIds.includes(element.id)); if (items.length) clipboardRef.current = cloneElements(items, 0, 0); return; }
      if (mod && event.key.toLowerCase() === "v") { event.preventDefault(); if (clipboardRef.current.length) { const clones = cloneElements(clipboardRef.current); commit([...history.present, ...clones]); setSelectedIds(clones.map((item) => item.id)); } return; }
      if (mod && event.key.toLowerCase() === "d") { event.preventDefault(); duplicateSelected(); return; }
      if (mod && event.key.toLowerCase() === "a") { event.preventDefault(); setSelectedIds(history.present.map((element) => element.id)); return; }
      if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); deleteSelected(); return; }
      if (event.key.startsWith("Arrow") && selectedIds.length) { event.preventDefault(); const amount = event.shiftKey ? 10 : 1; const dx = event.key === "ArrowLeft" ? -amount : event.key === "ArrowRight" ? amount : 0; const dy = event.key === "ArrowUp" ? -amount : event.key === "ArrowDown" ? amount : 0; commit(history.present.map((element) => selectedIds.includes(element.id) ? patchElement(element, { x: element.x + dx, y: element.y + dy } as Partial<SceneElement>) : element)); return; }
      if (event.key === "+" || event.key === "=") { setZoom(viewport.zoom + .1); return; } if (event.key === "-") { setZoom(viewport.zoom - .1); return; } if (event.key === "0") { fit(); return; }
      const next = toolForShortcut(event.key); if (next) { event.preventDefault(); chooseTool(next); return; } if (isHelpShortcut(event.key, event.shiftKey)) { event.preventDefault(); setHelpOpen(true); }
    };
    const onKeyUp = (event: KeyboardEvent) => { if (event.code === "Space") setSpacePressed(false); };
    window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp); return () => { window.removeEventListener("keydown", onKeyDown); window.removeEventListener("keyup", onKeyUp); };
  }, [chooseTool, commit, deleteSelected, duplicateSelected, exportOpen, fit, helpOpen, history.present, inspectorOpen, libraryOpen, menuOpen, mobileToolsOpen, redo, selectedIds, setZoom, textEditor, undo, viewport.zoom]);

  const textPosition = useMemo(() => { const element = elements.find((item) => item.id === textEditor?.id); if (!element) return null; return { left: element.x * viewport.zoom + viewport.x, top: element.y * viewport.zoom + viewport.y, width: Math.max(120, Math.abs(element.width) * viewport.zoom), height: Math.max(42, Math.abs(element.height) * viewport.zoom), fontSize: element.style.fontSize * viewport.zoom, textAlign: element.style.textAlign, fontFamily: element.style.fontFamily === "hand" ? "var(--font-hand), cursive" : element.style.fontFamily === "mono" ? "var(--font-geist-mono), monospace" : "var(--font-geist-sans), sans-serif" }; }, [elements, textEditor?.id, viewport]);
  const marqueeBox = marquee ? normalizeBounds(marquee.start, marquee.current) : null;

  return (
    <main className={`editor-shell tool-${tool}${spacePressed ? " is-panning" : ""}${showDots ? " show-dots" : ""}`}>
      <div className="floating-island board-identity">
        <BrandLockup compact />
        <button className="icon-button" onClick={() => setMenuOpen((open) => !open)} aria-label="Board menu" title="Board menu"><Menu size={17}/></button>
        <div className="title-cluster"><input value={title} onChange={(event) => { setTitle(event.target.value); setSaved(false); }} aria-label="Document title"/><span className={`save-status${saved ? " is-saved" : ""}`} aria-live="polite">{saved ? <Check size={11}/> : <span/>}{saved ? "Saved" : "Saving"}</span></div>
        {menuOpen && <div className="popover board-menu"><div className="menu-brand"><strong>JustDraw</strong><small>A calm canvas for clear ideas</small></div><button onClick={() => importRef.current?.click()}><Upload size={16}/>Import document</button><button onClick={() => { if (history.present.length && window.confirm("Clear every element? You can undo this action.")) { commit([]); setSelectedIds([]); } setMenuOpen(false); }}><Trash2 size={16}/>Clear board</button><hr/><button onClick={() => { setShowDots((value) => !value); setMenuOpen(false); }}><Grid2X2 size={16}/>{showDots ? "Hide dot grid" : "Show dot grid"}</button><button onClick={() => { setHelpOpen(true); setMenuOpen(false); }}><HelpCircle size={16}/>Shortcuts & help</button></div>}
      </div>

      <nav className="floating-island tool-island" aria-label="Drawing tools">
        {TOOLBAR_TOOLS.map(({ id, label, group }, index) => {
          const shortcut = shortcutForTool(id);
          const Icon = TOOL_ICONS[id];
          return <div key={id} className={`tool-slot group-${group}${index > 0 && TOOLBAR_TOOLS[index - 1].group !== group ? " group-start" : ""}`} data-tool={id}>
            <button className={tool === id || (id === "library" && libraryOpen) ? "is-active" : ""} onClick={() => chooseTool(id)} aria-label={`${label}${shortcut ? ` (${shortcut.key})` : ""}`} aria-keyshortcuts={shortcut?.key} aria-pressed={tool === id || (id === "library" && libraryOpen)} title={shortcut ? `${label} — ${shortcut.key}` : "Library — starter shapes and scenes"}>
              <Icon size={18} strokeWidth={1.85}/><span className="tool-label">{MOBILE_TOOL_LABELS[id] ?? label}</span>{shortcut && <kbd className="tool-keycap" aria-hidden="true">{shortcut.key}</kbd>}
            </button>
          </div>;
        })}
        <div className="tool-slot mobile-more"><button className={mobileToolsOpen ? "is-active" : ""} onClick={() => setMobileToolsOpen((open) => !open)} aria-label="More tools" aria-expanded={mobileToolsOpen}><MoreHorizontal size={20}/><span className="tool-label">More</span></button></div>
      </nav>

      {mobileToolsOpen && <div className="floating-island mobile-tool-menu" aria-label="More drawing tools">
        {TOOLBAR_TOOLS.filter(({ id }) => !["select", "rectangle", "arrow", "freehand", "eraser"].includes(id)).map(({ id, label }) => { const Icon = TOOL_ICONS[id]; return <button key={id} className={tool === id ? "is-active" : ""} onClick={() => chooseTool(id)}><Icon size={18}/><span>{label}</span></button>; })}
      </div>}

      <div className="floating-island top-actions"><div className="undo-group"><button className="icon-button" disabled={!history.past.length} onClick={undo} aria-label="Undo" title="Undo (⌘Z)"><Undo2 size={17}/></button><button className="icon-button" disabled={!history.future.length} onClick={redo} aria-label="Redo" title="Redo (⇧⌘Z)"><Redo2 size={17}/></button></div><div className="menu-wrap"><button className="export-button" onClick={() => setExportOpen((open) => !open)}><Download size={15}/><span>Export</span></button>{exportOpen && <div className="popover export-popover"><button onClick={exportPng}><ImageDown size={16}/><span><b>PNG image</b><small>High-resolution · 2×</small></span></button><button onClick={exportSvg}><ArrowDownToLine size={16}/><span><b>SVG vector</b><small>Editable and scalable</small></span></button><button onClick={exportJson}><FileJson size={16}/><span><b>JustDraw file</b><small>Keep editing later</small></span></button></div>}</div></div>

      <div className="workspace">
        <LibraryPanel open={libraryOpen} onClose={() => { setLibraryOpen(false); toolRef.current = "select"; setTool("select"); }} onInsert={insertLibrary}/>
        <div ref={boardRef} className="board" onPointerDown={handleBoardPointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp} onWheel={(event) => { event.preventDefault(); const screen = clientPoint(event); if (event.shiftKey) updateViewport((current) => ({ ...current, x: current.x - event.deltaY - event.deltaX })); else updateViewport((current) => zoomAt(current, screen, current.zoom * Math.exp(-event.deltaY * (event.ctrlKey || event.metaKey ? .004 : .0015)))); }} style={{ backgroundPosition: `${viewport.x}px ${viewport.y}px`, backgroundSize: `${24 * viewport.zoom}px ${24 * viewport.zoom}px` }}>
          <svg ref={svgRef} className="scene" width="100%" height="100%" data-export role="img" aria-label={`${title} drawing canvas`}>
            <g data-camera transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.zoom})`}>
              {elements.map((element) => <SceneElementView key={element.id} element={element} selected={selectedIds.includes(element.id)} erasing={eraseIds.includes(element.id)} onPointerDown={handleElementPointerDown} onDoubleClick={editElement}/>)}
              {draft && <SceneElementView element={draft} selected={false} erasing={false} onPointerDown={() => undefined} onDoubleClick={() => undefined}/>}
              {selectedElements.length > 0 && tool === "select" && <SelectionOverlay elements={selectedElements} single={selected} onHandleDown={handleResizeDown} onEndpointDown={handleEndpointDown}/>}
              {marqueeBox && <rect className="editor-overlay marquee" x={marqueeBox.x} y={marqueeBox.y} width={marqueeBox.width} height={marqueeBox.height} vectorEffect="non-scaling-stroke"/>}
            </g>
          </svg>
          {ready && !elements.length && !hasInteracted && <p className="empty-hint" aria-hidden="true">Choose a tool to start <span>·</span> ? for shortcuts</p>}
          {toolCoach && <div className="tool-coach" role="status" aria-live="polite" aria-atomic="true"><span><b>{toolCoach.label} selected</b><kbd>{toolCoach.key}</kbd></span><small>{toolCoach.coach}</small></div>}
          {textEditor && textPosition && <textarea autoFocus className="text-editor" style={textPosition} value={textEditor.value} onChange={(event) => setTextEditor({ ...textEditor, value: event.target.value })} onPointerDown={(event) => event.stopPropagation()} onBlur={finishText} onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") { event.preventDefault(); finishText(); } if (event.key === "Escape") { event.preventDefault(); if (textEditor.isNew) { commit(history.present.filter((element) => element.id !== textEditor.id)); setSelectedIds([]); } setTextEditor(null); } }} placeholder="Type something…" aria-label="Edit text"/>}
          {selectedElements.length > 0 && tool === "select" && <div className="selection-actions"><span>{selectedElements.length === 1 ? selected?.kind : `${selectedElements.length} items`}</span><button onClick={duplicateSelected} title="Duplicate (⌘D)"><Copy size={14}/></button><button onClick={deleteSelected} title="Delete"><Trash2 size={14}/></button></div>}
          <div className="zoom-controls"><button onClick={() => setZoom(viewport.zoom - .1)} aria-label="Zoom out"><Minus size={16}/></button><button className="zoom-value" onClick={() => setZoom(1)}>{Math.round(viewport.zoom * 100)}%</button><button onClick={() => setZoom(viewport.zoom + .1)} aria-label="Zoom in"><Plus size={16}/></button><span/><button onClick={fit} aria-label="Fit to content" title="Fit to content (0)"><Focus size={16}/></button></div>
          <div className="canvas-actions"><button className={showDots ? "active" : ""} onClick={() => setShowDots((value) => !value)} aria-label="Toggle dot grid" title="Toggle canvas dots"><Grid2X2 size={15}/></button><button className="shortcut-help-button" onClick={() => setHelpOpen(true)} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)"><HelpCircle size={15}/><span>Shortcuts</span><kbd aria-hidden="true">?</kbd></button></div>
          {stylePanelVisible && <button className="mobile-properties" onClick={() => setInspectorOpen(true)} aria-label="Open styles"><SlidersHorizontal size={17}/></button>}
        </div>
        <Inspector element={selected} selectionCount={selectedElements.length} style={inspectorStyle} visible={stylePanelVisible} open={inspectorOpen} onClose={() => setInspectorOpen(false)} onStyle={updateStyle} toolLocked={toolLocked} onToggleToolLock={toggleToolLock} onLabel={updateSelectedLabel} onAction={arrange}/>
      </div>
      <input ref={importRef} hidden type="file" accept=".json,.justdraw.json,application/json" onChange={importJson}/>
      {(libraryOpen || inspectorOpen) && <button className="drawer-scrim" onClick={() => { setLibraryOpen(false); setInspectorOpen(false); }} aria-label="Close panel"/>}
      {helpOpen && <div className="modal-backdrop" role="presentation" onMouseDown={() => setHelpOpen(false)}><section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title" onMouseDown={(event) => event.stopPropagation()}><header><div><span className="eyebrow">SHORTCUTS</span><h2 id="help-title">A few keys, right when you need them.</h2></div><button className="icon-button" onClick={() => setHelpOpen(false)} aria-label="Close help"><X size={18}/></button></header><div className="help-grid"><div><h3>Draw</h3>{[["R / O / D","Rectangle, ellipse, diamond"],["A / L","Arrow, line"],["P","Pencil"],["T / N","Text, note"],["E","Use the eraser"]].map(([keys,label]) => <p key={label}><kbd>{keys}</kbd><span>{label}</span></p>)}</div><div><h3>Navigate</h3>{[["V","Select"],["H","Hand tool"],["Space","Hold to pan"],["0","Fit content"],["?","Open this guide"]].map(([keys,label]) => <p key={label}><kbd>{keys}</kbd><span>{label}</span></p>)}</div><div><h3>Edit</h3>{[["⌘ / Ctrl Z","Undo"],["⌘ / Ctrl ⇧ Z","Redo"],["⌘ / Ctrl A","Select all"],["⌘ / Ctrl D","Duplicate"],["Arrow keys","Nudge selected"],["Esc","Cancel or select"]].map(([keys,label]) => <p key={label}><kbd>{keys}</kbd><span>{label}</span></p>)}</div></div><footer><RotateCcw size={15}/><span>Toolbar keycaps are shortcuts. Hold Space to pan; text fields keep their own typing shortcuts.</span></footer></section></div>}
    </main>
  );
}
