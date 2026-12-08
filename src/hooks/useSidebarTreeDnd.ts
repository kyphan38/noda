'use client';

import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { computeMidSortKey, parseDragPayload, type DragPayload } from '@/lib/folder-tree';

export interface OverTarget {
  targetId: string;
  position: 'before' | 'after';
}

export function computeDropSortKey(
  clientY: number,
  rect: DOMRect,
  beforeKey: number | undefined,
  currentKey: number | undefined,
  afterKey: number | undefined
): number {
  const before = clientY < rect.top + rect.height / 2;
  return before
    ? computeMidSortKey(
        typeof beforeKey === 'number' ? beforeKey : undefined,
        typeof currentKey === 'number' ? currentKey : undefined
      )
    : computeMidSortKey(
        typeof currentKey === 'number' ? currentKey : undefined,
        typeof afterKey === 'number' ? afterKey : undefined
      );
}

/**
 * Shared drag-and-drop state and rAF-throttled drop-indicator tracking for SidebarFolderTree.
 * All returned handlers are memoized so React.memo on tree branches stays effective.
 */
export function useSidebarTreeDnd() {
  const dragRef = useRef<DragPayload | null>(null);
  const [overTarget, setOverTarget] = useState<OverTarget | null>(null);

  const setOverTargetIfChanged = useCallback((next: OverTarget | null) => {
    setOverTarget((prev) => {
      if (prev?.targetId === next?.targetId && prev?.position === next?.position) return prev;
      return next;
    });
  }, []);

  // `dragover` fires at mousemove frequency; throttle the layout-reading
  // getBoundingClientRect() + position calc to at most once per paint via rAF.
  const dragOverFrameRef = useRef<number | null>(null);
  const pendingDragOverRef = useRef<{ el: HTMLDivElement; clientY: number; targetId: string } | null>(null);

  useEffect(() => {
    return () => {
      if (dragOverFrameRef.current != null) cancelAnimationFrame(dragOverFrameRef.current);
    };
  }, []);

  const scheduleDragOverUpdate = useCallback(
    (el: HTMLDivElement, clientY: number, targetId: string) => {
      pendingDragOverRef.current = { el, clientY, targetId };
      if (dragOverFrameRef.current != null) return;
      dragOverFrameRef.current = requestAnimationFrame(() => {
        dragOverFrameRef.current = null;
        const pending = pendingDragOverRef.current;
        pendingDragOverRef.current = null;
        if (!pending) return;
        const r = pending.el.getBoundingClientRect();
        const before = pending.clientY < r.top + r.height / 2;
        setOverTargetIfChanged({ targetId: pending.targetId, position: before ? 'before' : 'after' });
      });
    },
    [setOverTargetIfChanged]
  );

  const getPayload = useCallback((e: React.DragEvent): DragPayload | null => {
    const parsed = parseDragPayload(
      e.dataTransfer.getData('application/x-noda-sidebar-dnd') || e.dataTransfer.getData('text/plain')
    );
    // Some browsers expose types but return empty data during dragover/drop.
    return parsed ?? dragRef.current;
  }, []);

  const startDrag = useCallback((e: React.DragEvent, payload: DragPayload) => {
    dragRef.current = payload;
    const raw = JSON.stringify(payload);
    e.dataTransfer.setData('application/x-noda-sidebar-dnd', raw);
    e.dataTransfer.setData('text/plain', raw);
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  return {
    dragRef,
    overTarget,
    setOverTargetIfChanged,
    scheduleDragOverUpdate,
    getPayload,
    startDrag,
  };
}

export type SidebarTreeDnd = ReturnType<typeof useSidebarTreeDnd>;
