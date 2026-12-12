import { useLayoutEffect, useRef, useState } from "react";
import {
  defaultPanelRatio,
  maxPanelRatio,
  minPanelRatio,
  useCurrentRightPanel,
  useRightPanelStore,
} from "../right-panel/store";
import {
  defaultSidebarWidth,
  maxSidebarWidth,
  minSidebarWidth,
  useSidebarWidth,
} from "../sidebar/sidebar-width";
import { useWorkspaceStore } from "../workspace/store";

export function usePanelLayout() {
  const frame = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const browserWorkspaceOpen = useWorkspaceStore((state) => state.browserWorkspace !== null);
  const sidebarOpen = useWorkspaceStore((state) => state.sidebarOpen);
  const preferredSidebarWidth = useSidebarWidth((state) => state.width);
  const setSidebarWidth = useSidebarWidth((state) => state.setWidth);
  const { open, maximized } = useCurrentRightPanel((panel) => panel);
  const rightOpen = browserWorkspaceOpen || open;
  const rightExpanded = browserWorkspaceOpen || (open && maximized);
  const ratio = useRightPanelStore((state) => state.ratio);
  const setRatio = useRightPanelStore((state) => state.setRatio);

  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return;
    setViewportWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => setViewportWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const mainMin = Math.min(240, viewportWidth * 0.35);
  const panelMin = Math.min(160, viewportWidth * 0.25);
  const contentMin = mainMin + (rightOpen && !rightExpanded ? panelMin : 0);
  const sidebarMax = Math.max(0, Math.min(maxSidebarWidth, viewportWidth - contentMin));
  const expandedSidebarWidth = Math.min(preferredSidebarWidth, sidebarMax);
  const sidebarWidth = sidebarOpen ? expandedSidebarWidth : 0;
  const remaining = Math.max(0, viewportWidth - sidebarWidth);
  const rightMax = Math.max(0, Math.min(Math.max(remaining * maxPanelRatio, panelMin), remaining - mainMin));
  const rightMin = Math.min(rightMax, Math.max(remaining * minPanelRatio, panelMin));

  const available = "(100vw / var(--pi-window-zoom) - var(--app-shell-left-panel-width))";
  const rightWidth = !rightOpen
    ? "0px"
    : rightExpanded
      ? `calc(${available})`
      : `min(max(0px, calc(${available} - ${mainMin}px)), max(${panelMin}px, calc(${available} * ${ratio})))`;

  return {
    frame,
    browserWorkspaceOpen,
    sidebarOpen,
    sidebarWidth,
    expandedSidebarWidth,
    rightOpen,
    rightExpanded,
    rightWidth,
    sidebarSizing: {
      value: expandedSidebarWidth,
      min: Math.min(minSidebarWidth, sidebarMax),
      max: sidebarMax,
      resize: (width: number) => setSidebarWidth(Math.round(width)),
      reset: () => setSidebarWidth(defaultSidebarWidth),
    },
    rightSizing: {
      value: Math.min(rightMax, Math.max(rightMin, remaining * ratio)),
      min: rightMin,
      max: rightMax,
      resize: (width: number) => setRatio(width / remaining),
      reset: () => setRatio(defaultPanelRatio),
    },
  };
}
