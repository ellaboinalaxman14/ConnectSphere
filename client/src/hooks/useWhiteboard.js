import { useState, useRef, useEffect, useCallback } from "react";
import { fabric } from "fabric";
import socket from "../services/socket";

export const useWhiteboard = (roomId, userName) => {
  const canvasRef = useRef(null);
  const fabricCanvasRef = useRef(null);
  const [color, setColor] = useState("#000000");
  const [brushSize, setBrushSize] = useState(3);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isEraser, setIsEraser] = useState(false);
  const [tool, setTool] = useState("pen"); // pen, eraser, rectangle, circle, line

  // ============= INITIALIZE CANVAS =============

  useEffect(() => {
    if (!canvasRef.current) return;

    // Create fabric canvas
    const canvas = new fabric.Canvas(canvasRef.current, {
      isDrawingMode: true,
      width: canvasRef.current.parentElement?.clientWidth || 800,
      height: 500,
      backgroundColor: "#ffffff",
    });

    // Set drawing brush
    canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
    canvas.freeDrawingBrush.color = color;
    canvas.freeDrawingBrush.width = brushSize;

    fabricCanvasRef.current = canvas;

    // ============= DRAWING EVENTS =============

    // When a path is created (drawing)
    canvas.on("path:created", (event) => {
      if (!isDrawing) return;

      const path = event.path.toJSON();

      // Emit draw event to room
      socket.emit("draw", {
        roomId,
        path: path,
        userName: userName,
        color: color,
        brushSize: brushSize,
      });
    });

    // When drawing starts
    canvas.on("mouse:down", () => {
      setIsDrawing(true);
    });

    // When drawing ends
    canvas.on("mouse:up", () => {
      setIsDrawing(false);
    });

    // ============= OBJECT EVENTS =============

    // When a shape/object is added
    canvas.on("object:added", (event) => {
      // Ignore if it's a path (handled by path:created)
      if (event.target && event.target.type === "path") return;
      if (event.target && event.target.isDrawingMode) return;
      if (!event.target) return;

      // Emit shape added event
      socket.emit("shape-added", {
        roomId,
        shape: event.target.toJSON(),
        userName: userName,
      });
    });

    // When object is modified
    canvas.on("object:modified", (event) => {
      if (!event.target) return;

      socket.emit("shape-modified", {
        roomId,
        shape: event.target.toJSON(),
        userName: userName,
      });
    });

    // When object is removed
    canvas.on("object:removed", (event) => {
      if (!event.target) return;

      socket.emit("shape-removed", {
        roomId,
        shapeId: event.target.id || event.target._id,
        userName: userName,
      });
    });

    // ============= SOCKET LISTENERS =============

    // Receive draw event
    const handleDraw = async (data) => {
      try {
        if (!data.path || !fabricCanvasRef.current) return;

        // Enliven the path and add to canvas
        const objects = await fabric.util.enlivenObjects([data.path]);
        objects.forEach((obj) => {
          if (obj) {
            obj.selectable = false;
            obj.evented = false;
            fabricCanvasRef.current.add(obj);
          }
        });
        fabricCanvasRef.current.renderAll();
      } catch (error) {
        console.error("Error handling draw:", error);
      }
    };

    // Receive shape added
    const handleShapeAdded = async (data) => {
      try {
        if (!data.shape || !fabricCanvasRef.current) return;

        const objects = await fabric.util.enlivenObjects([data.shape]);
        objects.forEach((obj) => {
          if (obj) {
            fabricCanvasRef.current.add(obj);
          }
        });
        fabricCanvasRef.current.renderAll();
      } catch (error) {
        console.error("Error handling shape added:", error);
      }
    };

    // Receive shape modified
    const handleShapeModified = async (data) => {
      try {
        if (!data.shape || !fabricCanvasRef.current) return;

        const objects = await fabric.util.enlivenObjects([data.shape]);
        objects.forEach((obj) => {
          if (obj) {
            // Find and replace existing object
            const existing = fabricCanvasRef.current
              .getObjects()
              .find((o) => o.id === obj.id || o._id === obj._id);
            if (existing) {
              fabricCanvasRef.current.remove(existing);
            }
            fabricCanvasRef.current.add(obj);
          }
        });
        fabricCanvasRef.current.renderAll();
      } catch (error) {
        console.error("Error handling shape modified:", error);
      }
    };

    // Receive shape removed
    const handleShapeRemoved = (data) => {
      if (!fabricCanvasRef.current) return;

      const objects = fabricCanvasRef.current.getObjects();
      const toRemove = objects.find(
        (o) => o.id === data.shapeId || o._id === data.shapeId,
      );
      if (toRemove) {
        fabricCanvasRef.current.remove(toRemove);
        fabricCanvasRef.current.renderAll();
      }
    };

    // Receive clear board
    const handleClearBoard = () => {
      if (fabricCanvasRef.current) {
        fabricCanvasRef.current.clear();
        fabricCanvasRef.current.backgroundColor = "#ffffff";
        fabricCanvasRef.current.renderAll();
      }
    };

    // Register socket listeners
    socket.on("draw", handleDraw);
    socket.on("shape-added", handleShapeAdded);
    socket.on("shape-modified", handleShapeModified);
    socket.on("shape-removed", handleShapeRemoved);
    socket.on("clear-board", handleClearBoard);

    // ============= CLEANUP =============

    return () => {
      socket.off("draw", handleDraw);
      socket.off("shape-added", handleShapeAdded);
      socket.off("shape-modified", handleShapeModified);
      socket.off("shape-removed", handleShapeRemoved);
      socket.off("clear-board", handleClearBoard);

      if (fabricCanvasRef.current) {
        fabricCanvasRef.current.dispose();
        fabricCanvasRef.current = null;
      }
    };
  }, [roomId, userName, isDrawing]);

  // ============= UPDATE BRUSH =============

  // Update color
  useEffect(() => {
    if (fabricCanvasRef.current) {
      fabricCanvasRef.current.freeDrawingBrush.color = color;
      fabricCanvasRef.current.freeDrawingBrush.width = brushSize;
    }
  }, [color, brushSize]);

  // ============= TOOL FUNCTIONS =============

  // Set drawing mode
  const setDrawingMode = useCallback(
    (mode) => {
      setTool(mode);
      setIsEraser(mode === "eraser");

      if (!fabricCanvasRef.current) return;

      if (mode === "eraser") {
        fabricCanvasRef.current.isDrawingMode = true;
        fabricCanvasRef.current.freeDrawingBrush.color = "#ffffff";
        fabricCanvasRef.current.freeDrawingBrush.width = brushSize * 3;
      } else if (mode === "pen") {
        fabricCanvasRef.current.isDrawingMode = true;
        fabricCanvasRef.current.freeDrawingBrush.color = color;
        fabricCanvasRef.current.freeDrawingBrush.width = brushSize;
      } else {
        // Shapes (rectangle, circle, line)
        fabricCanvasRef.current.isDrawingMode = false;
        fabricCanvasRef.current.selection = false;
      }
    },
    [color, brushSize],
  );

  // ============= SHAPE FUNCTIONS =============

  // Add rectangle
  const addRectangle = useCallback(() => {
    if (!fabricCanvasRef.current) return;

    const rect = new fabric.Rect({
      left: 100 + Math.random() * 100,
      top: 100 + Math.random() * 100,
      width: 150,
      height: 100,
      fill: "transparent",
      stroke: color,
      strokeWidth: 2,
      selectable: true,
      evented: true,
    });

    fabricCanvasRef.current.add(rect);
    fabricCanvasRef.current.renderAll();

    socket.emit("shape-added", {
      roomId,
      shape: rect.toJSON(),
      userName: userName,
    });
  }, [roomId, userName, color]);

  // Add circle
  const addCircle = useCallback(() => {
    if (!fabricCanvasRef.current) return;

    const circle = new fabric.Circle({
      left: 100 + Math.random() * 100,
      top: 100 + Math.random() * 100,
      radius: 50,
      fill: "transparent",
      stroke: color,
      strokeWidth: 2,
      selectable: true,
      evented: true,
    });

    fabricCanvasRef.current.add(circle);
    fabricCanvasRef.current.renderAll();

    socket.emit("shape-added", {
      roomId,
      shape: circle.toJSON(),
      userName: userName,
    });
  }, [roomId, userName, color]);

  // Add text
  const addText = useCallback(() => {
    if (!fabricCanvasRef.current) return;

    const text = new fabric.Textbox("Type your text", {
      left: 100 + Math.random() * 100,
      top: 100 + Math.random() * 100,
      fontSize: 24,
      fill: color,
      selectable: true,
      evented: true,
      width: 200,
    });

    fabricCanvasRef.current.add(text);
    fabricCanvasRef.current.renderAll();

    socket.emit("shape-added", {
      roomId,
      shape: text.toJSON(),
      userName: userName,
    });
  }, [roomId, userName, color]);

  // ============= CLEAR BOARD =============

  const clearBoard = useCallback(() => {
    if (fabricCanvasRef.current) {
      fabricCanvasRef.current.clear();
      fabricCanvasRef.current.backgroundColor = "#ffffff";
      fabricCanvasRef.current.renderAll();

      socket.emit("clear-board", {
        roomId,
        userName: userName,
      });
    }
  }, [roomId, userName]);

  // ============= UNDO / REDO (Simple version) =============

  const undo = useCallback(() => {
    if (fabricCanvasRef.current) {
      const objects = fabricCanvasRef.current.getObjects();
      if (objects.length > 0) {
        const last = objects[objects.length - 1];
        fabricCanvasRef.current.remove(last);
        fabricCanvasRef.current.renderAll();

        socket.emit("shape-removed", {
          roomId,
          shapeId: last.id || last._id,
          userName: userName,
        });
      }
    }
  }, [roomId, userName]);

  // ============= SAVE / EXPORT =============

  const exportAsImage = useCallback(
    (format = "png") => {
      if (fabricCanvasRef.current) {
        const dataURL = fabricCanvasRef.current.toDataURL({
          format: format,
          quality: 0.8,
        });

        const link = document.createElement("a");
        link.download = `whiteboard-${roomId}.${format}`;
        link.href = dataURL;
        link.click();
      }
    },
    [roomId],
  );

  const getBoardState = useCallback(() => {
    if (fabricCanvasRef.current) {
      return fabricCanvasRef.current.toJSON();
    }
    return null;
  }, []);

  const loadBoardState = useCallback((state) => {
    if (fabricCanvasRef.current && state) {
      fabricCanvasRef.current.loadFromJSON(state, () => {
        fabricCanvasRef.current.renderAll();
      });
    }
  }, []);

  // ============= RESIZE =============

  const resizeCanvas = useCallback(() => {
    if (fabricCanvasRef.current && canvasRef.current) {
      const container = canvasRef.current.parentElement;
      if (container) {
        const width = container.clientWidth;
        const height = 500;
        fabricCanvasRef.current.setWidth(width);
        fabricCanvasRef.current.setHeight(height);
        fabricCanvasRef.current.renderAll();
      }
    }
  }, []);

  // Handle resize
  useEffect(() => {
    const handleResize = () => {
      resizeCanvas();
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [resizeCanvas]);

  return {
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
    getBoardState,
    loadBoardState,
    isDrawing,
    isEraser,
  };
};

export default useWhiteboard;
