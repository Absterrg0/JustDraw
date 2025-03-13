"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { 
  clearAllShapes, 
  initDraw, 
  updateDrawingMode,
} from "@/core/canvasLogic"
import { PropertiesPanel } from "./Properties-panel"
import { FloatingDock } from "./ui/floating-dock"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Square,
  Circle,
  ArrowRight,
  Diamond,
  Minus,
  Type,
  Pencil,
  MousePointer,
  Trash2,
} from "lucide-react"
import { ThemeToggle } from "./Theme"

export type PossibleShapes = "Rectangle" | "Circle" | "Triangle" | "Arrow" | "Diamond" | "Line" | "Text" | "Pencil" | "Select"

export type DrawingColor = "black" | "red" | "blue" | "green" | "yellow" | "purple"

export type StrokeWidth = 1 | 2 | 4 | 6

export default function Canvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [selectedShape, setSelectedShape] = useState<PossibleShapes>("Rectangle")
  const [selectedColor, setSelectedColor] = useState<DrawingColor>("black")
  const [strokeWidth, setStrokeWidth] = useState<StrokeWidth>(2)
  const [showProperties, setShowProperties] = useState(false)
  const [canvasInit, isCanvasInit] = useState(false)
  const [showClearShortcut, setShowClearShortcut] = useState(false)
  const [showPropertiesShortcut, setShowPropertiesShortcut] = useState(false)
  
  // Generate a unique user ID for this session

  const shapes = [
    { shape: "Select" as PossibleShapes, icon: <MousePointer className="h-5 w-5" />, shortcut: "1" },
    { shape: "Rectangle" as PossibleShapes, icon: <Square className="h-5 w-5" />, shortcut: "2" },
    { shape: "Circle" as PossibleShapes, icon: <Circle className="h-5 w-5" />, shortcut: "3" },
    { shape: "Arrow" as PossibleShapes, icon: <ArrowRight className="h-5 w-5" />, shortcut: "4" },
    { shape: "Diamond" as PossibleShapes, icon: <Diamond className="h-5 w-5" />, shortcut: "5" },
    { shape: "Line" as PossibleShapes, icon: <Minus className="h-5 w-5" />, shortcut: "6" },
    { shape: "Text" as PossibleShapes, icon: <Type className="h-5 w-5" />, shortcut: "7" },
    { shape: "Pencil" as PossibleShapes, icon: <Pencil className="h-5 w-5" />, shortcut: "8" },
  ]

  const initializeCanvas = useCallback(() => {
    if (canvasRef.current && !canvasInit) {
      initDraw(canvasRef.current, selectedShape)
      isCanvasInit(true)
    }
  }, [selectedShape, canvasInit])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const keyMap: Record<string, PossibleShapes | undefined> = {
        "1": "Select",
        "2": "Rectangle",
        "3": "Circle",
        "4": "Arrow",
        "5": "Diamond",
        "6": "Line",
        "7": "Text",
        "8": "Pencil"
      }
      const shape = keyMap[e.key]
      if (shape) {
        setSelectedShape(shape)
      }

      if (e.ctrlKey && e.shiftKey && e.key === "Delete") {
        e.preventDefault()
        clearAllShapes()
      }

      // Handle both uppercase and lowercase P
      if (e.ctrlKey && e.shiftKey && (e.key === "P" || e.key === "p")) {
        e.preventDefault()
        setShowProperties((prevState) => !prevState)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [])

  useEffect(() => {
    initializeCanvas()
  }, [initializeCanvas])

  useEffect(() => {
    if (canvasRef.current && canvasInit) {
      updateDrawingMode(selectedShape, selectedColor, strokeWidth)
    }
  }, [selectedShape, selectedColor, strokeWidth, canvasInit])

 


  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <header className="border-b border-border bg-background p-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-primary">JustDraw</h1>

        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {showProperties && (
          <PropertiesPanel
            selectedColor={selectedColor}
            setSelectedColor={setSelectedColor}
            strokeWidth={strokeWidth}
            setStrokeWidth={setStrokeWidth}
            onClose={() => setShowProperties(false)}
          />
        )}
        {/* Floating Dock */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10">
          <FloatingDock
            selectedShape={selectedShape}
            setSelectedShape={setSelectedShape}
            items={shapes.map((item) => ({
              title: item.shape,
              icon: item.icon,
              shortcut: item.shortcut
            }))}
            desktopClassName="shadow-lg border border-border"
          />
        </div>

        {/* Canvas Area */}
        <div className="flex-1 overflow-hidden relative bg-[#f5f5f5] dark:bg-zinc-800">
          <canvas
            ref={canvasRef}
            width={2000}
            height={1000}
            className={cn(
              selectedShape === "Select" ? "cursor-default" : "cursor-crosshair",
              selectedShape === "Pencil" && "cursor-pencil"
            )}
          />
          

        </div>

        {/* Properties Button with Hover Effect */}
        <div className="absolute bottom-6 right-6 z-10">
          <Button
            variant="outline"
            size="sm"
            className="relative"
            onClick={() => setShowProperties(!showProperties)}
            onMouseEnter={() => setShowPropertiesShortcut(true)}
            onMouseLeave={() => setShowPropertiesShortcut(false)}
          >
            Properties
            {showPropertiesShortcut && (
              <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-background border border-border text-xs rounded px-2 py-1 whitespace-nowrap shadow-md">
                <kbd className="font-mono">Ctrl + Shift + P</kbd>
              </div>
            )}
          </Button>
        </div>

        {/* Clear Canvas Button with Hover Effect */}
        <div className="absolute bottom-6 right-32 z-10">
          <Button
            variant="destructive"
            size="sm"
            className="flex items-center gap-2 px-4 py-2 shadow-md transition-all"
            onClick={() => clearAllShapes()}
            onMouseEnter={() => setShowClearShortcut(true)}
            onMouseLeave={() => setShowClearShortcut(false)}
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear Canvas</span>
            {showClearShortcut && (
              <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-background border border-border text-xs rounded px-2 py-1 whitespace-nowrap shadow-md">
                <kbd className="font-mono">Ctrl + Shift + Delete</kbd>
              </div>
            )}
          </Button>
        </div>
      </div>

      {/* Room Dialog */}

    </div>
  )
}