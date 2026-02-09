'use client';

import React, { useState, useCallback } from 'react';
import { WidgetPosition, DashboardWidget } from '@/lib/dashboard-spec';
import { Move, Maximize2, Minimize2 } from 'lucide-react';

interface DashboardGridProps {
  layout: WidgetPosition[];
  widgets: DashboardWidget[];
  onLayoutChange?: (layout: WidgetPosition[]) => void;
  editable?: boolean;
  renderWidget: (widget: DashboardWidget, position: WidgetPosition) => React.ReactNode;
  columns?: number;
  rowHeight?: number;
  gap?: number;
}

const GRID_COLUMNS = 12;
const ROW_HEIGHT = 200; // px per row unit
const GAP = 16;         // px between widgets

export const DashboardGrid: React.FC<DashboardGridProps> = ({
  layout,
  widgets,
  onLayoutChange,
  editable = false,
  renderWidget,
  columns = GRID_COLUMNS,
  rowHeight = ROW_HEIGHT,
  gap = GAP,
}) => {
  const [dragState, setDragState] = useState<{
    widgetId: string;
    type: 'move' | 'resize';
    startX: number;
    startY: number;
    startPos: WidgetPosition;
  } | null>(null);

  const [hoveredCell, setHoveredCell] = useState<{ x: number; y: number } | null>(null);

  // Column width calculation (relative)
  const colPercent = 100 / columns;

  // Total rows
  const totalRows = Math.max(
    layout.reduce((max, pos) => Math.max(max, pos.y + pos.h), 0),
    editable ? 4 : 1
  );

  // Get widget by ID
  const getWidget = (id: string) => widgets.find(w => w.id === id);

  // Handle drag start
  const handleDragStart = useCallback(
    (widgetId: string, type: 'move' | 'resize', e: React.MouseEvent) => {
      if (!editable) return;
      e.preventDefault();
      const pos = layout.find(p => p.widgetId === widgetId);
      if (!pos) return;
      setDragState({ widgetId, type, startX: e.clientX, startY: e.clientY, startPos: { ...pos } });
    },
    [editable, layout]
  );

  // Handle drag
  const handleDrag = useCallback(
    (e: React.MouseEvent) => {
      if (!dragState || !onLayoutChange) return;

      const gridEl = e.currentTarget as HTMLElement;
      const rect = gridEl.getBoundingClientRect();
      const colWidth = rect.width / columns;
      const rowPx = rowHeight + gap;

      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;

      const deltaCol = Math.round(dx / colWidth);
      const deltaRow = Math.round(dy / rowPx);

      const newLayout = layout.map(pos => {
        if (pos.widgetId !== dragState.widgetId) return pos;

        if (dragState.type === 'move') {
          return {
            ...pos,
            x: Math.max(0, Math.min(columns - pos.w, dragState.startPos.x + deltaCol)),
            y: Math.max(0, dragState.startPos.y + deltaRow),
          };
        } else {
          return {
            ...pos,
            w: Math.max(2, Math.min(columns - pos.x, dragState.startPos.w + deltaCol)),
            h: Math.max(1, dragState.startPos.h + deltaRow),
          };
        }
      });

      onLayoutChange(newLayout);
    },
    [dragState, layout, onLayoutChange, columns, rowHeight, gap]
  );

  const handleDragEnd = useCallback(() => {
    setDragState(null);
  }, []);

  return (
    <div
      className="relative w-full"
      onMouseMove={dragState ? handleDrag : undefined}
      onMouseUp={dragState ? handleDragEnd : undefined}
      onMouseLeave={dragState ? handleDragEnd : undefined}
      style={{
        minHeight: totalRows * (rowHeight + gap),
      }}
    >
      {/* Grid background (edit mode only) */}
      {editable && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `
              linear-gradient(to right, rgba(148, 163, 184, 0.08) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(148, 163, 184, 0.08) 1px, transparent 1px)
            `,
            backgroundSize: `${colPercent}% ${rowHeight + gap}px`,
          }}
        />
      )}

      {/* Widgets */}
      {layout.map(pos => {
        const widget = getWidget(pos.widgetId);
        if (!widget) return null;

        const isDragging = dragState?.widgetId === pos.widgetId;

        return (
          <div
            key={pos.widgetId}
            className={`absolute transition-all ${isDragging ? 'z-50 opacity-80' : 'z-10'} ${
              editable ? 'group' : ''
            }`}
            style={{
              left: `calc(${(pos.x / columns) * 100}% + ${gap / 2}px)`,
              top: pos.y * (rowHeight + gap) + gap / 2,
              width: `calc(${(pos.w / columns) * 100}% - ${gap}px)`,
              height: pos.h * (rowHeight + gap) - gap,
            }}
          >
            {/* Edit mode handles */}
            {editable && (
              <>
                {/* Move handle */}
                <div
                  className="absolute -top-0 left-0 right-0 h-6 cursor-move opacity-0 group-hover:opacity-100 transition-opacity z-20 flex items-center justify-center"
                  onMouseDown={e => handleDragStart(pos.widgetId, 'move', e)}
                >
                  <div className="px-2 py-0.5 bg-violet-600 rounded-b-md flex items-center gap-1">
                    <Move className="w-3 h-3 text-white" />
                    <span className="text-[9px] text-white font-bold">DRAG</span>
                  </div>
                </div>

                {/* Resize handle */}
                <div
                  className="absolute bottom-0 right-0 w-5 h-5 cursor-se-resize opacity-0 group-hover:opacity-100 transition-opacity z-20 flex items-end justify-end"
                  onMouseDown={e => handleDragStart(pos.widgetId, 'resize', e)}
                >
                  <div className="w-3 h-3 border-b-2 border-r-2 border-violet-400 rounded-br-sm" />
                </div>

                {/* Selection ring */}
                <div className="absolute inset-0 rounded-xl border-2 border-transparent group-hover:border-violet-300 pointer-events-none transition-colors" />
              </>
            )}

            {/* Widget content */}
            <div className="w-full h-full overflow-hidden rounded-xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              {renderWidget(widget, pos)}
            </div>
          </div>
        );
      })}

      {/* Empty state for edit mode */}
      {editable && layout.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-violet-50 flex items-center justify-center mx-auto mb-4">
              <Maximize2 className="w-8 h-8 text-violet-400" />
            </div>
            <p className="text-slate-500 text-sm font-medium">Click "Add Widget" to get started</p>
            <p className="text-slate-400 text-xs mt-1">Widgets will appear here in a grid layout</p>
          </div>
        </div>
      )}
    </div>
  );
};

