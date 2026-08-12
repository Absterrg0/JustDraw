export type Tool =
  | "select"
  | "hand"
  | "rectangle"
  | "ellipse"
  | "diamond"
  | "arrow"
  | "line"
  | "freehand"
  | "text"
  | "note"
  | "library";

export type ElementKind =
  | "rectangle"
  | "ellipse"
  | "diamond"
  | "arrow"
  | "line"
  | "freehand"
  | "text"
  | "note"
  | "icon";

export type TextAlign = "left" | "center" | "right";
export type StrokeStyle = "solid" | "dashed" | "dotted";

export interface ElementStyle {
  stroke: string;
  fill: string;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  opacity: number;
  roughness: number;
  corner: number;
  fontSize: number;
  textAlign: TextAlign;
}

export interface Point {
  x: number;
  y: number;
}

interface BaseElement {
  id: string;
  kind: ElementKind;
  x: number;
  y: number;
  width: number;
  height: number;
  seed: number;
  style: ElementStyle;
  label?: string;
}

export interface ShapeElement extends BaseElement {
  kind: "rectangle" | "ellipse" | "diamond" | "note" | "text" | "icon";
  iconKey?: string;
}

export interface LinearElement extends BaseElement {
  kind: "line" | "arrow";
}

export interface FreehandElement extends BaseElement {
  kind: "freehand";
  points: Point[];
}

export type SceneElement = ShapeElement | LinearElement | FreehandElement;

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface SceneDocument {
  version: 2;
  title: string;
  elements: SceneElement[];
  viewport: Viewport;
  updatedAt: string;
}

export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}
