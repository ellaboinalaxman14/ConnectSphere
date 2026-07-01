import React, { useEffect } from "react";
import useWhiteboard from "../hooks/useWhiteboard";
import { useAuth } from "../context/AuthContext";

const Whiteboard = ({ roomId }) => {
  const { user } = useAuth();
  const userName = user?.user?.name || "Anonymous";

  const {
    canvasRef,
    color,
    setColor,
    brushSize,
    setBrushSize,
    tool,
    setDrawingMode,
    addRectangle,
    addCircle,
    addText,
    clearBoard,
    undo,
    exportAsImage,
    isDrawing,
    isEraser,
  } = useWhiteboard(roomId, userName);

  // Colors for quick pick
  const colors = [
    "#000000",
    "#FF0000",
    "#00FF00",
    "#0000FF",
    "#FFFF00",
    "#FF00FF",
    "#00FFFF",
    "#FFA500",
    "#800080",
    "#008000",
    "#800000",
    "#008080",
  ];

  return (
    <div className="bg-white rounded-lg shadow-lg overflow-hidden">
      {/* Toolbar */}
      <div className="bg-gray-100 p-3 border-b flex flex-wrap items-center gap-2">
        {/* Tools */}
        <div className="flex items-center space-x-1">
          <button
            onClick={() => setDrawingMode("pen")}
            className={`p-2 rounded ${tool === "pen" ? "bg-blue-500 text-white" : "hover:bg-gray-200"}`}
            title="Pen"
          >
            ✏️
          </button>
          <button
            onClick={() => setDrawingMode("eraser")}
            className={`p-2 rounded ${tool === "eraser" ? "bg-blue-500 text-white" : "hover:bg-gray-200"}`}
            title="Eraser"
          >
            🧹
          </button>
          <button
            onClick={addRectangle}
            className="p-2 rounded hover:bg-gray-200"
            title="Rectangle"
          >
            ⬜
          </button>
          <button
            onClick={addCircle}
            className="p-2 rounded hover:bg-gray-200"
            title="Circle"
          >
            ⭕
          </button>
          <button
            onClick={addText}
            className="p-2 rounded hover:bg-gray-200"
            title="Text"
          >
            📝
          </button>
        </div>

        <div className="w-px h-8 bg-gray-300"></div>

        {/* Color Picker */}
        <div className="flex items-center space-x-1">
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-8 h-8 rounded cursor-pointer border border-gray-300"
            title="Color Picker"
          />
          <div className="flex space-x-0.5">
            {colors.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={`w-5 h-5 rounded border ${color === c ? "border-2 border-blue-500" : "border-gray-300"}`}
                style={{ backgroundColor: c }}
                title={c}
              />
            ))}
          </div>
        </div>

        <div className="w-px h-8 bg-gray-300"></div>

        {/* Brush Size */}
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-600">Size:</span>
          <input
            type="range"
            min="1"
            max="20"
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-24"
          />
          <span className="text-sm text-gray-600">{brushSize}px</span>
        </div>

        <div className="w-px h-8 bg-gray-300"></div>

        {/* Actions */}
        <div className="flex items-center space-x-1">
          <button
            onClick={undo}
            className="p-2 rounded hover:bg-gray-200"
            title="Undo"
          >
            ↩️
          </button>
          <button
            onClick={clearBoard}
            className="p-2 rounded hover:bg-red-100 text-red-600"
            title="Clear Board"
          >
            🗑️
          </button>
          <button
            onClick={() => exportAsImage("png")}
            className="p-2 rounded hover:bg-gray-200"
            title="Export as PNG"
          >
            💾
          </button>
        </div>

        {/* Status */}
        <div className="ml-auto text-sm text-gray-500">
          {isDrawing ? "✍️ Drawing..." : "🖱️ Click to draw"}
          {isEraser && " 🧹 Eraser mode"}
        </div>
      </div>

      {/* Canvas */}
      <div className="relative" style={{ minHeight: "500px" }}>
        <canvas
          ref={canvasRef}
          className="w-full"
          style={{ display: "block", background: "#ffffff" }}
        />
      </div>

      {/* Info Bar */}
      <div className="bg-gray-50 p-2 border-t text-xs text-gray-400 flex justify-between">
        <span>💡 Draw with your mouse or touch</span>
        <span>{roomId ? `Room: ${roomId}` : "No room"}</span>
      </div>
    </div>
  );
};

export default Whiteboard;
