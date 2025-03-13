import type { DrawingColor, StrokeWidth } from "@/components/Canvas"
import type { possibleShapes, Shape } from "./canvasType"
import {
  debouncedSaveToLocalStorage,
  drawArrowhead,
  drawDiamond,
  findShapeUnderCursor,
  handleKeyDown,
  loadFromLocalStorage,
  saveToLocalStorage,
} from "./helper-functions"
export let cursorBlinkInterval: number | null = null

export let cursorVisible = true

export let currentCanvas: HTMLCanvasElement | null = null
export let ctx: CanvasRenderingContext2D | null = null
export const drawnShapes: Shape[] = []
let isDrawing = false
let startX = 0
let startY = 0
let currentShape: possibleShapes = "Rectangle"
let currentColor: DrawingColor = "black"
let currentStrokeWidth: StrokeWidth = 2
export let activeShapeTextEdit: Shape | null = null
export let isEditingShapeText = false

// Text-specific variables
export let isAddingText = false
const currentFontSize = 20
export let activeTextShape: Shape | null = null

// For pencil drawing - initialize with empty array to avoid undefined error
export let pencilPoints: Array<{ x: number; y: number }> = []

// For shape editing
export let selectedShapeIndex: number | null = null
let isDraggingShape = false
let dragOffsetX = 0
let dragOffsetY = 0
let dragStartPoint = { x: 0, y: 0 }

// For shape resizing
export let isResizing = false
export let activeResizeHandle: string | null = null
const RESIZE_HANDLE_SIZE = 8

// Set up cursor blinking effect
export function setupCursorBlink() {
  // Clear any existing interval
  if (cursorBlinkInterval) {
    clearInterval(cursorBlinkInterval)
  }

  // Start a new interval
  cursorVisible = true
  cursorBlinkInterval = window.setInterval(() => {
    cursorVisible = !cursorVisible
    if (currentCanvas) {
      clearCanvas(drawnShapes, currentCanvas)
    }
  }, 500) // Blink every 500ms
}

export function startTextEditing(textShape: Shape, x: number, y: number) {
  if (textShape?.type !== "Text" || !currentCanvas) return

  // First, finish any existing text editing
  finishTextEditing()

  // Mark this shape as being edited
  textShape.isEditing = true
  activeTextShape = textShape
  isAddingText = true

  // Set up cursor blinking
  setupCursorBlink()

  // Focus on the canvas to receive keyboard input
  currentCanvas.focus()
}

export function finishTextEditing() {
  // Stop cursor blinking
  if (cursorBlinkInterval) {
    clearInterval(cursorBlinkInterval)
    cursorBlinkInterval = null
  }

  if (activeTextShape && activeTextShape.type === "Text") {
    // Remove editing flag
    activeTextShape.isEditing = false

    // If text is empty, remove the shape
    if (activeTextShape.text.trim() === "") {
      const index = drawnShapes.findIndex((shape) => shape === activeTextShape)
      if (index !== -1) {
        drawnShapes.splice(index, 1)
      }
    }
    saveToLocalStorage()
  }

  activeTextShape = null
  isAddingText = false

  if (currentCanvas) {
    clearCanvas(drawnShapes, currentCanvas)
  }
}

export function updateDrawingMode(shape: possibleShapes, color: DrawingColor = "black", strokeWidth: StrokeWidth = 2) {
  // Properly clean up text editing before changing modes
  if (activeTextShape && currentShape === "Text") {
    finishTextEditing()

    // Reset isAddingText flag
    isAddingText = false

    // Reset drawing state
    isDrawing = false
  }

  currentShape = shape
  currentColor = color
  currentStrokeWidth = strokeWidth

  // Reset selection when changing modes
  if (shape !== "Select") {
    selectedShapeIndex = null
  }

  // Redraw canvas to reflect changes
  if (currentCanvas) {
    clearCanvas(drawnShapes, currentCanvas)
  }
}

export function initDraw(canvas: HTMLCanvasElement, type: possibleShapes) {
  // Clean up any existing text editing
  finishTextEditing()

  // Assign to global ctx
  ctx = canvas.getContext("2d")
  if (!ctx) {
    return
  }

  currentCanvas = canvas
  currentShape = type

  // Set canvas to full page size
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight

  // Initialize the canvas
  ctx.fillStyle = "rgba(0,0,0)"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.strokeStyle = "rgba(255,255,255)" // Default to white for now

  // Remove existing event listeners to prevent duplicates
  canvas.removeEventListener("mousedown", handleMouseDown)
  canvas.removeEventListener("mousemove", handleMouseMove)
  canvas.removeEventListener("mouseup", handleMouseUp)
  canvas.removeEventListener("mouseout", handleMouseUp)
  canvas.removeEventListener("dblclick", handleDoubleClick)
  window.removeEventListener("keydown", handleKeyDown)

  // Add event listeners
  canvas.addEventListener("mousedown", handleMouseDown)
  canvas.addEventListener("mousemove", handleMouseMove)
  canvas.addEventListener("mouseup", handleMouseUp)
  canvas.addEventListener("mouseout", handleMouseUp)
  canvas.addEventListener("dblclick", handleDoubleClick)
  window.addEventListener("keydown", handleKeyDown)

  // Handle window resize for full-page canvas
  window.addEventListener("resize", () => {
    if (canvas && ctx) {
      // Save existing shapes
      const tempShapes = [...drawnShapes]

      // Resize canvas
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight

      // Redraw everything
      clearCanvas(tempShapes, canvas)
    }
  })

  loadFromLocalStorage()

  if (currentCanvas) {
    clearCanvas(drawnShapes, currentCanvas)
  }

  // Reset drawing state
  isDrawing = false
  isAddingText = false
}

export function deleteSelectedShape() {
  if (selectedShapeIndex !== null) {
    // Remove the shape from the array
    drawnShapes.splice(selectedShapeIndex, 1)

    // Reset selection
    selectedShapeIndex = null

    // Redraw canvas
    if (currentCanvas) {
      clearCanvas(drawnShapes, currentCanvas)
    }
    saveToLocalStorage()
  }
}

function handleDoubleClick(e: MouseEvent) {
  if (!currentCanvas) return

  const rect = currentCanvas.getBoundingClientRect()
  const x = e.clientX - rect.left
  const y = e.clientY - rect.top

  // Find shape under cursor
  const shapeIndex = findShapeUnderCursor(x, y)

  if (shapeIndex !== null) {
    selectedShapeIndex = shapeIndex

    // If double-clicked on a text shape, enable editing
    const shape = drawnShapes[shapeIndex]
    if (shape?.type === "Text") {
      startTextEditing(shape, x, y)
    }

    if (currentCanvas) {
      clearCanvas(drawnShapes, currentCanvas)
    }
  }
}

// Check if a point is over a resize handle
function getResizeHandleUnderCursor(x: number, y: number, shape: Shape): string | null {
  if (!shape) return null

  // Define handle positions based on shape type
  const handles: { [key: string]: { x: number; y: number } } = {}

  if (shape.type === "rect") {
    // Rectangle handles
    handles.topLeft = { x: shape.x, y: shape.y }
    handles.topRight = { x: shape.x + shape.width, y: shape.y }
    handles.bottomLeft = { x: shape.x, y: shape.y + shape.height }
    handles.bottomRight = { x: shape.x + shape.width, y: shape.y + shape.height }
    handles.top = { x: shape.x + shape.width / 2, y: shape.y }
    handles.right = { x: shape.x + shape.width, y: shape.y + shape.height / 2 }
    handles.bottom = { x: shape.x + shape.width / 2, y: shape.y + shape.height }
    handles.left = { x: shape.x, y: shape.y + shape.height / 2 }
  } else if (shape.type === "circle") {
    // Circle handles
    const angleStep = Math.PI / 4
    for (let i = 0; i < 8; i++) {
      const angle = i * angleStep
      const handleX = shape.x + Math.cos(angle) * shape.radiusX
      const handleY = shape.y + Math.sin(angle) * shape.radiusY
      handles[`handle${i}`] = { x: handleX, y: handleY }
    }
  } else if (shape.type === "Diamond") {
    // Diamond handles
    handles.top = { x: shape.x, y: shape.y - shape.height / 2 }
    handles.right = { x: shape.x + shape.width / 2, y: shape.y }
    handles.bottom = { x: shape.x, y: shape.y + shape.height / 2 }
    handles.left = { x: shape.x - shape.width / 2, y: shape.y }
  } else if (shape.type === "Line" || shape.type === "Arrow") {
    // Line/Arrow handles
    handles.start = { x: shape.x1, y: shape.y1 }
    handles.end = { x: shape.x2, y: shape.y2 }
  } else if (shape.type === "Text") {
    // Text handles - use bounding box
    const ctx = currentCanvas?.getContext("2d")
    if (ctx) {
      ctx.font = `${shape.fontSize}px Arial, sans-serif`
      const lines = shape.text.split("\n")
      let maxWidth = 0
      for (const line of lines) {
        const lineWidth = ctx.measureText(line).width
        maxWidth = Math.max(maxWidth, lineWidth)
      }
      const lineHeight = shape.fontSize * 1.2
      const totalHeight = lines.length * lineHeight

      handles.topLeft = { x: shape.x - maxWidth / 2, y: shape.y - totalHeight / 2 }
      handles.topRight = { x: shape.x + maxWidth / 2, y: shape.y - totalHeight / 2 }
      handles.bottomLeft = { x: shape.x - maxWidth / 2, y: shape.y + totalHeight / 2 }
      handles.bottomRight = { x: shape.x + maxWidth / 2, y: shape.y + totalHeight / 2 }
    }
  }

  // Check if cursor is over any handle
  for (const handleName in handles) {
    const handle = handles[handleName]
    const distance = Math.sqrt(Math.pow(x - handle!.x, 2) + Math.pow(y - handle!.y, 2))
    if (distance <= RESIZE_HANDLE_SIZE) {
      return handleName
    }
  }

  return null
}

function handleMouseDown(e: MouseEvent) {
  if (!currentCanvas) return

  if (isEditingShapeText) {
    finishShapeTextEditing()
  }
  // Finish any ongoing text editing
  if (activeTextShape) {
    finishTextEditing()
  }

  const rect = currentCanvas.getBoundingClientRect()
  const x = e.clientX - rect.left
  const y = e.clientY - rect.top

  // Check if we're clicking on a resize handle of a selected shape
  if (selectedShapeIndex !== null) {
    const shape = drawnShapes[selectedShapeIndex]
    const handleName = getResizeHandleUnderCursor(x, y, shape)

    if (handleName) {
      isResizing = true
      activeResizeHandle = handleName
      dragStartPoint = { x, y }
      return
    }
  }

  if (currentShape === "Text") {
    // For text, create a new text shape at click position
    isAddingText = true
    startX = x
    startY = y

    // Create a new text shape
    const newTextShape: Shape = {
      type: "Text",
      x: x,
      y: y,
      text: "",
      fontSize: currentFontSize,
      color: currentColor,
      isEditing: true,
    }

    drawnShapes.push(newTextShape)
    selectedShapeIndex = drawnShapes.length - 1
    activeTextShape = newTextShape

    // Start editing the new text
    setupCursorBlink()

    // Focus on the canvas to receive keyboard input
    currentCanvas.focus()
    return
  }

  if (currentShape === "Select") {
    // In select mode, check if we're clicking on a shape
    const shapeIndex = findShapeUnderCursor(x, y)

    if (shapeIndex !== null) {
      selectedShapeIndex = shapeIndex
      const shape = drawnShapes[shapeIndex]

      isDraggingShape = true

      // Calculate offset for dragging
      if (shape?.type === "rect" || shape?.type === "Diamond" || shape?.type === "circle" || shape?.type === "Text") {
        dragOffsetX = x - shape.x
        dragOffsetY = y - shape.y
      } else if (shape?.type === "Line" || shape?.type === "Arrow") {
        // Store the start point for calculating movement
        dragStartPoint = { x, y }
      } else if (shape?.type === "Pencil") {
        // For pencil, store start point
        dragStartPoint = { x, y }
      }

      clearCanvas(drawnShapes, currentCanvas)
      return
    } else {
      // Clicked on empty space, deselect
      selectedShapeIndex = null
      clearCanvas(drawnShapes, currentCanvas)
      return
    }
  }

  // Reset selection when starting a new drawing
  selectedShapeIndex = null
  isDraggingShape = false
  isResizing = false
  activeResizeHandle = null

  isDrawing = true

  // Get canvas-relative coordinates
  startX = x
  startY = y

  // For pencil tool, initialize the points array
  if (currentShape === "Pencil") {
    pencilPoints = [{ x: startX, y: startY }]
  }
}

function handleMouseUp(e: MouseEvent) {
  if (!currentCanvas) return

  // If resizing, stop the resize
  if (isResizing) {
    isResizing = false
    activeResizeHandle = null
    saveToLocalStorage()
    return
  }

  // If dragging a shape, just stop the drag
  if (isDraggingShape) {
    isDraggingShape = false
    saveToLocalStorage()
    return
  }

  // Don't process if we're not actually drawing or adding text
  if (!isDrawing && !isAddingText) return

  // If we're in text mode, leave it for text editing, don't finish drawing
  if (isAddingText) return

  isDrawing = false

  // Get canvas-relative coordinates
  const rect = currentCanvas.getBoundingClientRect()
  const currentX = e.clientX - rect.left
  const currentY = e.clientY - rect.top

  // Remember current shape index before adding a new one
  const newShapeIndex = drawnShapes.length

  switch (currentShape) {
    case "Rectangle":
      const width = currentX - startX
      const height = currentY - startY
      drawnShapes.push({
        type: "rect",
        x: startX,
        y: startY,
        width,
        height,
        color: currentColor,
        strokeWidth: currentStrokeWidth,
      })
      break
    case "Circle":
      const radiusX = Math.abs(currentX - startX)
      const radiusY = Math.abs(currentY - startY)
      drawnShapes.push({
        type: "circle",
        x: startX,
        y: startY,
        radiusX,
        radiusY,
        color: currentColor,
        strokeWidth: currentStrokeWidth,
      })
      break
    case "Diamond":
      drawnShapes.push({
        type: "Diamond",
        x: (startX + currentX) / 2, // Center X
        y: (startY + currentY) / 2, // Center Y
        width: Math.abs(currentX - startX),
        height: Math.abs(currentY - startY),
        color: currentColor,
        strokeWidth: currentStrokeWidth,
      })
      break
    case "Line":
      drawnShapes.push({
        type: "Line",
        x1: startX,
        y1: startY,
        x2: currentX,
        y2: currentY,
        color: currentColor,
        strokeWidth: currentStrokeWidth,
      })
      break
    case "Arrow":
      // Calculate angle for arrowhead
      const dx = currentX - startX
      const dy = currentY - startY
      const angle = Math.atan2(dy, dx)

      drawnShapes.push({
        type: "Arrow",
        x1: startX,
        y1: startY,
        x2: currentX,
        y2: currentY,
        arrowSize: 15,
        color: currentColor,
        strokeWidth: currentStrokeWidth,
      })
      break
    case "Pencil":
      if (pencilPoints.length > 1) {
        drawnShapes.push({
          type: "Pencil",
          points: [...pencilPoints],
          color: currentColor,
          strokeWidth: currentStrokeWidth,
        })
      }
      pencilPoints = []
      break
  }

  // Auto-select the newly created shape
  selectedShapeIndex = newShapeIndex

  saveToLocalStorage()

  // Redraw with the new shape selected
  if (currentCanvas) {
    clearCanvas(drawnShapes, currentCanvas)
  }
}

function handleMouseMove(e: MouseEvent) {
  if (!ctx || !currentCanvas) return

  const rect = currentCanvas.getBoundingClientRect()
  const currentX = e.clientX - rect.left
  const currentY = e.clientY - rect.top

  // Handle shape resizing
  if (isResizing && selectedShapeIndex !== null && activeResizeHandle) {
    const shape = drawnShapes[selectedShapeIndex]
    const deltaX = currentX - dragStartPoint.x
    const deltaY = currentY - dragStartPoint.y

    // Update shape based on which handle is being dragged
    if (shape?.type === "rect") {
      if (activeResizeHandle === "topLeft") {
        shape.x += deltaX
        shape.y += deltaY
        shape.width -= deltaX
        shape.height -= deltaY
      } else if (activeResizeHandle === "topRight") {
        shape.y += deltaY
        shape.width += deltaX
        shape.height -= deltaY
      } else if (activeResizeHandle === "bottomLeft") {
        shape.x += deltaX
        shape.width -= deltaX
        shape.height += deltaY
      } else if (activeResizeHandle === "bottomRight") {
        shape.width += deltaX
        shape.height += deltaY
      } else if (activeResizeHandle === "top") {
        shape.y += deltaY
        shape.height -= deltaY
      } else if (activeResizeHandle === "right") {
        shape.width += deltaX
      } else if (activeResizeHandle === "bottom") {
        shape.height += deltaY
      } else if (activeResizeHandle === "left") {
        shape.x += deltaX
        shape.width -= deltaX
      }

      // Ensure width and height don't go negative
      if (shape.width < 1) {
        shape.width = 1
      }
      if (shape.height < 1) {
        shape.height = 1
      }
    } else if (shape?.type === "circle") {
      // For circle, adjust radius based on which handle is being dragged
      const handleIndex = Number.parseInt(activeResizeHandle.replace("handle", ""))
      const angle = handleIndex * (Math.PI / 4)

      // Calculate new radius based on mouse position
      const dx = currentX - shape.x
      const dy = currentY - shape.y
      const distance = Math.sqrt(dx * dx + dy * dy)

      // Adjust radiusX and radiusY proportionally
      if (handleIndex % 2 === 0) {
        // Cardinal directions (0, 2, 4, 6) - maintain aspect ratio
        const ratio = shape.radiusY / shape.radiusX
        shape.radiusX = distance
        shape.radiusY = distance * ratio
      } else {
        // Diagonal directions (1, 3, 5, 7) - allow non-uniform scaling
        shape.radiusX = Math.abs(dx)
        shape.radiusY = Math.abs(dy)
      }

      // Ensure minimum radius
      if (shape.radiusX < 1) shape.radiusX = 1
      if (shape.radiusY < 1) shape.radiusY = 1
    } else if (shape?.type === "Diamond") {
      if (activeResizeHandle === "top") {
        shape.height += 2 * deltaY
      } else if (activeResizeHandle === "right") {
        shape.width += 2 * deltaX
      } else if (activeResizeHandle === "bottom") {
        shape.height += 2 * deltaY
      } else if (activeResizeHandle === "left") {
        shape.width += 2 * deltaX
      }

      // Ensure minimum size
      if (shape.width < 2) shape.width = 2
      if (shape.height < 2) shape.height = 2
    } else if (shape?.type === "Line" || shape?.type === "Arrow") {
      if (activeResizeHandle === "start") {
        shape.x1 = currentX
        shape.y1 = currentY
      } else if (activeResizeHandle === "end") {
        shape.x2 = currentX
        shape.y2 = currentY
      }
    } else if (shape?.type === "Text") {
      // For text, we'll just scale the font size
      if (activeResizeHandle.includes("Right") || activeResizeHandle.includes("Bottom")) {
        // Increase font size
        shape.fontSize = Math.max(8, shape.fontSize + deltaY / 10)
      } else if (activeResizeHandle.includes("Left") || activeResizeHandle.includes("Top")) {
        // Decrease font size
        shape.fontSize = Math.max(8, shape.fontSize - deltaY / 10)
      }
    }

    // Update drag start point for next move
    dragStartPoint = { x: currentX, y: currentY }

    clearCanvas(drawnShapes, currentCanvas)
    debouncedSaveToLocalStorage()
    return
  }

  // Handle shape dragging
  if (isDraggingShape && selectedShapeIndex !== null) {
    const shape = drawnShapes[selectedShapeIndex]

    if (shape?.type === "rect" || shape?.type === "Diamond" || shape?.type === "circle" || shape?.type === "Text") {
      // Simple position update
      shape.x = currentX - dragOffsetX
      shape.y = currentY - dragOffsetY
    } else if (shape?.type === "Arrow" || shape?.type === "Line") {
      // Calculate movement delta
      const deltaX = currentX - dragStartPoint.x
      const deltaY = currentY - dragStartPoint.y

      // Update all points
      shape.x1 += deltaX
      shape.y1 += deltaY
      shape.x2 += deltaX
      shape.y2 += deltaY

      // Update drag start point for next move
      dragStartPoint = { x: currentX, y: currentY }
    } else if (shape?.type === "Pencil" && shape.points) {
      // Calculate movement delta
      const deltaX = currentX - dragStartPoint.x
      const deltaY = currentY - dragStartPoint.y

      // Move all points
      for (let i = 0; i < shape.points.length; i++) {
        if (shape?.points[i]?.x && shape?.points[i]?.y) {
          shape.points[i]!.x += deltaX
          shape.points[i]!.y += deltaY
        }
      }

      // Update drag start point for next move
      dragStartPoint = { x: currentX, y: currentY }
    }

    clearCanvas(drawnShapes, currentCanvas)
    debouncedSaveToLocalStorage()
    return
  }

  // Don't do drawing preview if we're adding text
  if (isAddingText) return

  // Update cursor based on what's under it
  if (currentShape === "Select" && selectedShapeIndex !== null) {
    const shape = drawnShapes[selectedShapeIndex]
    const handleName = getResizeHandleUnderCursor(currentX, currentY, shape)

    if (handleName) {
      // Set cursor based on which handle is under the mouse
      if (
        (handleName.includes("top") && handleName.includes("Left")) ||
        (handleName.includes("bottom") && handleName.includes("Right"))
      ) {
        currentCanvas.style.cursor = "nwse-resize"
      } else if (
        (handleName.includes("top") && handleName.includes("Right")) ||
        (handleName.includes("bottom") && handleName.includes("Left"))
      ) {
        currentCanvas.style.cursor = "nesw-resize"
      } else if (handleName.includes("left") || handleName.includes("right")) {
        currentCanvas.style.cursor = "ew-resize"
      } else if (handleName.includes("top") || handleName.includes("bottom")) {
        currentCanvas.style.cursor = "ns-resize"
      } else {
        currentCanvas.style.cursor = "move"
      }
      return
    }
  }

  if (!isDrawing) {
    // Show cursor as pointer when hovering over a shape in select mode
    if (currentShape === "Select" && currentCanvas) {
      const shapeIndex = findShapeUnderCursor(currentX, currentY)
      currentCanvas.style.cursor = shapeIndex !== null ? "move" : "default"
    }
    return
  }

  // Skip drawing preview for text
  if (currentShape === "Text") {
    return
  }

  // Clear and redraw
  clearCanvas(drawnShapes, currentCanvas)

  // Draw current shape
  ctx.strokeStyle = currentColor === "black" ? "rgba(255,255,255)" : currentColor // Default to white if black
  ctx.lineWidth = currentStrokeWidth

  switch (currentShape) {
    case "Rectangle":
      const width = currentX - startX
      const height = currentY - startY
      ctx.strokeRect(startX, startY, width, height)
      break
    case "Circle":
      const radiusX = Math.abs(currentX - startX)
      const radiusY = Math.abs(currentY - startY)
      ctx.beginPath()
      ctx.ellipse(startX, startY, radiusX, radiusY, 0, 0, 2 * Math.PI)
      ctx.stroke()
      break
    case "Diamond":
      drawDiamond(
        ctx,
        (startX + currentX) / 2,
        (startY + currentY) / 2,
        Math.abs(currentX - startX),
        Math.abs(currentY - startY),
      )
      break
    case "Line":
      ctx.beginPath()
      ctx.moveTo(startX, startY)
      ctx.lineTo(currentX, currentY)
      ctx.stroke()
      break
    case "Arrow":
      // Draw straight line
      ctx.beginPath()
      ctx.moveTo(startX, startY)
      ctx.lineTo(currentX, currentY)
      ctx.stroke()

      // Calculate angle for arrowhead
      const dx = currentX - startX
      const dy = currentY - startY
      const angle = Math.atan2(dy, dx)

      // Draw arrowhead
      drawArrowhead(ctx, currentX, currentY, angle, 15)
      break
    case "Pencil":
      // Add the current point to the pencil points array
      pencilPoints.push({ x: currentX, y: currentY })

      // Draw the pencil stroke
      if (pencilPoints.length > 0) {
        ctx.beginPath()
        ctx.moveTo(pencilPoints[0]!.x, pencilPoints[0]!.y)

        for (let i = 1; i < pencilPoints.length; i++) {
          ctx.lineTo(pencilPoints[i]!.x, pencilPoints[i]!.y)
        }

        ctx.stroke()
      }
      break
  }
}

function drawStraightArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  arrowSize: number,
) {
  // Draw the line
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()

  // Calculate angle for arrowhead
  const dx = x2 - x1
  const dy = y2 - y1
  const angle = Math.atan2(dy, dx)

  // Draw arrowhead
  drawArrowhead(ctx, x2, y2, angle, arrowSize)
}

// Draw resize handles for a shape
function drawResizeHandles(ctx: CanvasRenderingContext2D, shape: Shape) {
  if (!shape) return

  ctx.fillStyle = "rgba(0, 255, 255, 0.8)" // Cyan for handles

  // Define handle positions based on shape type
  const handles: { [key: string]: { x: number; y: number } } = {}

  if (shape.type === "rect") {
    // Rectangle handles
    handles.topLeft = { x: shape.x, y: shape.y }
    handles.topRight = { x: shape.x + shape.width, y: shape.y }
    handles.bottomLeft = { x: shape.x, y: shape.y + shape.height }
    handles.bottomRight = { x: shape.x + shape.width, y: shape.y + shape.height }
    handles.top = { x: shape.x + shape.width / 2, y: shape.y }
    handles.right = { x: shape.x + shape.width, y: shape.y + shape.height / 2 }
    handles.bottom = { x: shape.x + shape.width / 2, y: shape.y + shape.height }
    handles.left = { x: shape.x, y: shape.y + shape.height / 2 }
  } else if (shape.type === "circle") {
    // Circle handles
    const angleStep = Math.PI / 4
    for (let i = 0; i < 8; i++) {
      const angle = i * angleStep
      const handleX = shape.x + Math.cos(angle) * shape.radiusX
      const handleY = shape.y + Math.sin(angle) * shape.radiusY
      handles[`handle${i}`] = { x: handleX, y: handleY }
    }
  } else if (shape.type === "Diamond") {
    // Diamond handles
    handles.top = { x: shape.x, y: shape.y - shape.height / 2 }
    handles.right = { x: shape.x + shape.width / 2, y: shape.y }
    handles.bottom = { x: shape.x, y: shape.y + shape.height / 2 }
    handles.left = { x: shape.x - shape.width / 2, y: shape.y }
  } else if (shape.type === "Line" || shape.type === "Arrow") {
    // Line/Arrow handles
    handles.start = { x: shape.x1, y: shape.y1 }
    handles.end = { x: shape.x2, y: shape.y2 }
  } else if (shape.type === "Text") {
    // Text handles - use bounding box
    const ctx = currentCanvas?.getContext("2d")
    if (ctx) {
      ctx.font = `${shape.fontSize}px Arial, sans-serif`
      const lines = shape.text.split("\n")
      let maxWidth = 0
      for (const line of lines) {
        const lineWidth = ctx.measureText(line).width
        maxWidth = Math.max(maxWidth, lineWidth)
      }
      const lineHeight = shape.fontSize * 1.2
      const totalHeight = lines.length * lineHeight

      handles.topLeft = { x: shape.x - maxWidth / 2, y: shape.y - totalHeight / 2 }
      handles.topRight = { x: shape.x + maxWidth / 2, y: shape.y - totalHeight / 2 }
      handles.bottomLeft = { x: shape.x - maxWidth / 2, y: shape.y + totalHeight / 2 }
      handles.bottomRight = { x: shape.x + maxWidth / 2, y: shape.y + totalHeight / 2 }
    }
  }

  // Draw each handle
  for (const handleName in handles) {
    const handle = handles[handleName]
    ctx.beginPath()
    ctx.arc(handle!.x, handle!.y, RESIZE_HANDLE_SIZE / 2, 0, 2 * Math.PI)
    ctx.fill()
  }
}

export function clearCanvas(existingShapes: Shape[], canvas: HTMLCanvasElement) {
  const localCtx = canvas.getContext("2d")
  if (!localCtx) {
    return
  }

  // Clear and set background
  localCtx.clearRect(0, 0, canvas.width, canvas.height)
  localCtx.fillStyle = "rgba(0,0,0)"
  localCtx.fillRect(0, 0, canvas.width, canvas.height)

  // Redraw all saved shapes
  existingShapes.forEach((shape, index) => {
    if (!shape) return

    // Set stroke style - use white for black color on dark background
    const shapeColor = shape.color === "black" ? "rgba(255,255,255)" : shape.color
    localCtx.strokeStyle = shapeColor

    // Set line width
    if (shape.type !== "Text") {
      localCtx.lineWidth = shape.strokeWidth
    }

    // Highlight selected shape with a different color
    if (index === selectedShapeIndex) {
      localCtx.strokeStyle = "rgba(0, 255, 255, 0.8)" // Cyan for selected shape
    }

    switch (shape.type) {
      case "rect":
        localCtx.strokeRect(shape.x, shape.y, shape.width, shape.height)

        // Draw text inside rectangle if it exists
        if (shape.text) {
          // Center text in the rectangle both horizontally and vertically
          renderShapeText(localCtx, shape, shape.x + shape.width / 2, shape.y + shape.height / 2)
        }
        break

      case "circle":
        localCtx.beginPath()
        localCtx.ellipse(shape.x, shape.y, shape.radiusX, shape.radiusY, 0, 0, 2 * Math.PI)
        localCtx.stroke()

        // Draw text at the center of circle
        if (shape.text) {
          renderShapeText(localCtx, shape, shape.x, shape.y)
        }
        break

      case "Diamond":
        drawDiamond(localCtx, shape.x, shape.y, shape.width, shape.height)

        // Draw text at the center of diamond
        if (shape.text) {
          renderShapeText(localCtx, shape, shape.x, shape.y)
        }
        break

      case "Line":
        localCtx.beginPath()
        localCtx.moveTo(shape.x1, shape.y1)
        localCtx.lineTo(shape.x2, shape.y2)
        localCtx.stroke()

        // Draw text at the middle of the line
        if (shape.text) {
          const midX = (shape.x1 + shape.x2) / 2
          const midY = (shape.y1 + shape.y2) / 2
          renderShapeText(localCtx, shape, midX, midY)
        }
        break

      case "Arrow":
        drawStraightArrow(localCtx, shape.x1, shape.y1, shape.x2, shape.y2, shape.arrowSize)

        // Draw text at the middle of the arrow
        if (shape.text) {
          const midX = (shape.x1 + shape.x2) / 2
          const midY = (shape.y1 + shape.y2) / 2
          renderShapeText(localCtx, shape, midX, midY)
        }
        break

      case "Pencil":
        if (shape.points && shape.points.length > 0) {
          localCtx.beginPath()
          localCtx.moveTo(shape.points[0]!.x, shape.points[0]!.y)

          for (let i = 1; i < shape.points.length; i++) {
            localCtx.lineTo(shape.points[i]!.x, shape.points[i]!.y)
          }

          localCtx.stroke()
        }
        break

      // Replace the 'Text' case in the clearCanvas function with this improved version:
      case "Text":
        // Set text properties
        localCtx.font = `${shape.fontSize}px Arial, sans-serif`
        localCtx.fillStyle = shapeColor
        localCtx.textAlign = "center" // Center text horizontally
        localCtx.textBaseline = "middle" // Center text vertically

        // Handle multi-line text
        const lines = shape.text.split("\n")
        const lineHeight = shape.fontSize * 1.2

        // Calculate total height of text block
        const totalHeight = lines.length * lineHeight

        // Start y position should account for the entire text block
        // This centers the whole text block vertically at the shape.y position
        let startY = shape.y - totalHeight / 2 + lineHeight / 2

        for (let i = 0; i < lines.length; i++) {
          // Draw each line of text
          localCtx.fillText(lines[i]!, shape.x, startY)

          // Move to next line
          startY += lineHeight
        }

        // If this text is being edited, draw cursor
        if (shape.isEditing && cursorVisible) {
          // Calculate cursor position based on text width
          const lastLine = lines[lines.length - 1]
          const textWidth = localCtx.measureText(lastLine!).width

          // Position cursor at the end of the last line
          const cursorX = shape.x + textWidth / 2
          const cursorY = startY - lineHeight // Position at the last line

          // Draw cursor as a vertical line
          localCtx.beginPath()
          localCtx.moveTo(cursorX, cursorY - shape.fontSize / 2)
          localCtx.lineTo(cursorX, cursorY + shape.fontSize / 2)
          localCtx.strokeStyle = "rgba(255, 255, 255, 0.8)"
          localCtx.lineWidth = 1
          localCtx.stroke()
        }

        // If this text is selected, draw a highlight box
        if (index === selectedShapeIndex) {
          // Calculate overall width of the text box
          let maxWidth = 0
          for (const line of lines) {
            const lineWidth = localCtx.measureText(line).width
            maxWidth = Math.max(maxWidth, lineWidth)
          }

          // Draw selection box around the text
          localCtx.strokeStyle = "rgba(0, 255, 255, 0.8)"
          localCtx.strokeRect(shape.x - maxWidth / 2 - 4, shape.y - totalHeight / 2 - 4, maxWidth + 8, totalHeight + 8)
        }
        break
    }

    // Draw resize handles if this shape is selected
    if (index === selectedShapeIndex) {
      drawResizeHandles(localCtx, shape)
    }
  })
}

export function clearAllShapes(): void {
  // Clean up text editing
  finishTextEditing()

  // Clear all shapes
  drawnShapes.length = 0

  // Reset selection
  selectedShapeIndex = null

  // Reset all drawing states
  isDrawing = false
  isAddingText = false
  isResizing = false
  activeResizeHandle = null

  // Redraw the canvas
  if (currentCanvas) {
    clearCanvas(drawnShapes, currentCanvas)
    localStorage.removeItem("canvasData")
  }
}

export function finishShapeTextEditing() {
  if (cursorBlinkInterval) {
    clearInterval(cursorBlinkInterval)
    cursorBlinkInterval = null

    if (activeShapeTextEdit && activeShapeTextEdit.type !== "Text") {
      activeShapeTextEdit.isTextEditing = false

      saveToLocalStorage()
    }

    activeShapeTextEdit = null
    isEditingShapeText = false

    if (currentCanvas) {
      clearCanvas(drawnShapes, currentCanvas)
    }
  }
}

function renderShapeText(ctx: CanvasRenderingContext2D, shape: Shape, x: number, y: number) {
  if (!shape?.text) return

  const fontSize = shape.fontSize || 16
  ctx.font = `${fontSize}px Arial, sans-serif`
  ctx.fillStyle = shape.color === "black" ? "rgba(255,255,255)" : shape.color
  ctx.textAlign = "center" // Center text horizontally
  ctx.textBaseline = "middle" // Center text vertically

  // Handle multi-line text
  const lines = shape.text.split("\n")
  const lineHeight = fontSize * 1.2

  // Calculate vertical centering offset
  const totalTextHeight = lines.length * lineHeight

  // Start with the top line position, centered around the target y coordinate
  let startY = y - totalTextHeight / 2 + lineHeight / 2

  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i]!, x, startY)
    startY += lineHeight
  }

  // If this shape is being text-edited, draw cursor
  if (shape?.type !== "Text" && shape?.isTextEditing && cursorVisible) {
    const lastLine = lines[lines.length - 1]
    const textWidth = ctx.measureText(lastLine!).width

    // Calculate cursor position for centered text
    const cursorX = x + textWidth / 2

    // Position at the last line
    const cursorY = y + totalTextHeight / 2 - lineHeight / 2

    // Draw cursor
    ctx.beginPath()
    ctx.moveTo(cursorX, cursorY - fontSize / 2)
    ctx.lineTo(cursorX, cursorY + fontSize / 2)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.8)"
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

export function handleShapeTextInput(e: KeyboardEvent) {
  if (!activeShapeTextEdit || !currentCanvas) {
    return
  }

  if (e.key == "Escape") {
    finishShapeTextEditing()
  } else if (e.key == "Backspace") {
    if (activeShapeTextEdit.text && activeShapeTextEdit.text.length > 0) {
      activeShapeTextEdit.text = activeShapeTextEdit.text.slice(0, -1)
      clearCanvas(drawnShapes, currentCanvas)
    }
  } else if (e.key == "Enter") {
    if (activeShapeTextEdit != undefined) {
      activeShapeTextEdit.text += "\n"
      clearCanvas(drawnShapes, currentCanvas)
    }
  } else if (e.key.length === 1) {
    if (activeShapeTextEdit !== undefined) {
      activeShapeTextEdit.text += e.key
      clearCanvas(drawnShapes, currentCanvas)
    }
  }
}

export function startShapeTextEditing(shape: Shape) {
  if (!shape || !currentCanvas) {
    return null
  }

  finishTextEditing()
  finishShapeTextEditing()

  if (shape.text == undefined) {
    shape.text = ""
  }

  if (shape.fontSize == undefined) {
    shape.fontSize = 16
  }

  if (shape.type !== "Text") {
    shape.isTextEditing = true
    activeShapeTextEdit = shape
    isEditingShapeText = true
  }

  // Setup cursor blinking immediately
  setupCursorBlink()

  // Force an immediate canvas redraw to show cursor
  clearCanvas(drawnShapes, currentCanvas)

  currentCanvas.focus()
}


// Add this to your canvasLogic.ts file

let isMultiplayerMode = false;
let currentRoomId: string | null = null;

// Access the WebSocket instance from window
function getDrawingSocket(): WebSocket | null {
  if (typeof window !== 'undefined') {
    return (window as any).drawingSocket;
  }
  return null;
}

// Initialize multiplayer mode
export function initMultiplayerMode(roomId: string) {
  isMultiplayerMode = true;
  currentRoomId = roomId;
  console.log(`Initialized multiplayer mode for room: ${roomId}`);
}

// Exit multiplayer mode
export function exitMultiplayerMode() {
  isMultiplayerMode = false;
  currentRoomId = null;
}

// Send drawing event over WebSocket
export function sendDrawingEvent(eventType: string, eventData: any) {
  const socket = getDrawingSocket();
  
  if (isMultiplayerMode && socket && socket.readyState === WebSocket.OPEN && currentRoomId) {
    socket.send(JSON.stringify({
      type: "message",
      roomId: currentRoomId,
      message: {
        drawingEvent: true,
        eventType,
        ...eventData
      }
    }));
  }
}

// Modify your existing drawing functions to broadcast events
// For example, within the mousedown handler:
/*
function handleMouseDown(e: MouseEvent) {
  // Existing logic...
  
  // Broadcast to other users
  if (isMultiplayerMode) {
    sendDrawingEvent('mousedown', {
      x: e.offsetX,
      y: e.offsetY,
      shape: currentShape,
      color: currentColor,
      width: strokeWidth
    });
  }
}
*/

// Similarly modify mouseMove, mouseUp, etc.

// Handle received drawing events
export function handleReceivedDrawingEvent(data: any) {
  if (!data.drawingEvent) return;
  
  switch (data.eventType) {
    case 'mousedown':
      // Simulate mousedown with the received coordinates
      // You'll need to implement this based on your drawing logic
      break;
    case 'mousemove':
      // Simulate mousemove
      break;
    case 'mouseup':
      // Simulate mouseup
      break;
    // Add other event types as needed
  }
}

// Set up listener for drawing events
export function setupDrawingEventListener() {
  const socket = getDrawingSocket();
  
  if (socket) {
    const existingOnMessage = socket.onmessage;
    
    socket.onmessage = (event) => {
      // Call existing handler
      if (existingOnMessage) {
        existingOnMessage.call(socket, event);
      }
      
      try {
        const data = JSON.parse(event.data);
        
        // Check if this is a drawing event
        if (data.type === "message" && data.message?.drawingEvent) {
          handleReceivedDrawingEvent(data.message);
        }
      } catch (error) {
        console.error("Error handling drawing event:", error);
      }
    };
  }
}
