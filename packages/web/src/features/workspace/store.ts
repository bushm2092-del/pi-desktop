import { create } from "zustand";
import type { ChatImage, ComposerModelChoice, WorkspaceView } from "@pi-desktop/protocol";
import { isCompactWorkspace } from "../shell/compact-workspace";
import { createWorkspaceNavigation, type WorkspaceNavigation } from "./navigation";

export type SectionKey = "pinned" | "projects" | "recent";
export type SettingsSection =
  | "general"
  | "appearance"
  | "notifications"
  | "shortcuts"
  | "remote"
  | "archived"
  | "models"
  | "integrations"
  | "plugins"
  | "cleanup";

/** 草稿和未归属任何会话的输入使用这个 key。 */
export const HOME_DRAFT_KEY = "home";
const BOARD_DRAFT_PREFIX = "board:";
export function boardDraftKey(projectId: string | null) {
  return BOARD_DRAFT_PREFIX + (projectId ?? "none");
}

function isDraft(key: string) {
  return key === HOME_DRAFT_KEY || key.startsWith(BOARD_DRAFT_PREFIX);
}
export const DEFAULT_MODEL_CHOICE: ComposerModelChoice = { model: null, effort: null };

export interface DraftImage extends ChatImage {
  id: string;
  name: string;
}

export type BrowserWorkspace = "overview" | { owner: string | null; tabId: string } | null;

interface WorkspaceState extends WorkspaceNavigation {
  browserWorkspace: BrowserWorkspace;
  sidebarOpen: boolean;
  /** 首页新聊天要归属的项目。 */
  draftProjectId: string | null;
  collapsedSections: Record<SectionKey, boolean>;
  expandedProjects: Record<string, boolean>;
  /** 点过“展开显示”的项目。 */
  fullyShownProjects: Record<string, boolean>;
  /** “最近”区域是否显示全部聊天。 */
  showAllRecent: boolean;
  drafts: Record<string, string>;
  draftImages: Record<string, DraftImage[]>;
  createProjectOpen: boolean;
  editingProjectId: string | null;
  removingProjectId: string | null;
  draftModelChoices: Record<string, ComposerModelChoice>;
  modelChoices: WorkspaceView["modelChoices"];
  readingPositions: WorkspaceView["readingPositions"];
  settingsOpen: boolean;
  settingsSection: SettingsSection;
  searchOpen: boolean;
  resumeFrom?: string;

  startNewChat: (projectId?: string | null) => void;
  toggleSidebar: () => void;
  toggleSection: (key: SectionKey) => void;
  setProjectsExpanded: (ids: string[], expanded: boolean) => void;
  showAllThreads: (projectId: string) => void;
  setDraft: (key: string, value: string) => void;
  updateDraftImages: (key: string, update: (images: DraftImage[]) => DraftImage[]) => void;
  setModelChoice: (key: string, choice: ComposerModelChoice) => void;
  setReadingPosition: (threadId: string, top: WorkspaceView["readingPositions"][string]) => void;
  set: (patch: Partial<WorkspaceState>) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get, store) => {
  const navigation = createWorkspaceNavigation(set, get, store);
  return {
    ...navigation,
    browserWorkspace: null,
    sidebarOpen: !isCompactWorkspace(),
    draftProjectId: null,
    collapsedSections: { pinned: false, projects: false, recent: false },
    expandedProjects: {},
    fullyShownProjects: {},
    showAllRecent: false,
    drafts: {},
    draftImages: {},
    createProjectOpen: false,
    editingProjectId: null,
    removingProjectId: null,
    draftModelChoices: {},
    modelChoices: {},
    readingPositions: {},
    settingsOpen: false,
    settingsSection: "general",
    searchOpen: false,

    openBoard: () => {
      if (get().browserWorkspace) set({ browserWorkspace: null });
      navigation.openBoard();
      if (isCompactWorkspace()) set({ sidebarOpen: false });
    },
    openThread: (id) => {
      if (get().browserWorkspace) set({ browserWorkspace: null });
      navigation.openThread(id);
      if (isCompactWorkspace()) set({ sidebarOpen: false });
    },
    goHome: () => {
      if (get().browserWorkspace) set({ browserWorkspace: null });
      navigation.goHome();
    },
    goBack: () => {
      if (get().browserWorkspace) {
        set({ browserWorkspace: null });
        return;
      }
      navigation.goBack();
    },
    goForward: () => {
      if (get().browserWorkspace) set({ browserWorkspace: null });
      navigation.goForward();
    },
    startNewChat: (projectId) => {
      if (isCompactWorkspace()) set({ sidebarOpen: false });
      if (projectId !== undefined) set({ draftProjectId: projectId });
      get().setModelChoice(HOME_DRAFT_KEY, DEFAULT_MODEL_CHOICE);
      get().goHome();
    },
    toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
    toggleSection: (key) =>
      set((state) => ({
        collapsedSections: { ...state.collapsedSections, [key]: !state.collapsedSections[key] },
      })),
    setProjectsExpanded: (ids, expanded) =>
      set((state) => ({
        expandedProjects: {
          ...state.expandedProjects,
          ...Object.fromEntries(ids.map((id) => [id, expanded])),
        },
      })),
    showAllThreads: (projectId) =>
      set((state) => ({ fullyShownProjects: { ...state.fullyShownProjects, [projectId]: true } })),
    setDraft: (key, value) => set((state) => ({ drafts: { ...state.drafts, [key]: value } })),
    updateDraftImages: (key, update) =>
      set((state) => ({
        draftImages: { ...state.draftImages, [key]: update(state.draftImages[key] ?? []) },
      })),
    setModelChoice: (key, choice) =>
      set((state) =>
        isDraft(key)
          ? { draftModelChoices: { ...state.draftModelChoices, [key]: choice } }
          : { modelChoices: { ...state.modelChoices, [key]: choice } },
      ),
    setReadingPosition: (threadId, top) =>
      set((state) =>
        (state.readingPositions[threadId] ?? null) === top
          ? state
          : { readingPositions: { ...state.readingPositions, [threadId]: top } },
      ),
    set: (patch) => set(patch),
  };
});

export function modelChoiceFor(state: WorkspaceState, key: string) {
  return (isDraft(key) ? state.draftModelChoices : state.modelChoices)[key] ?? DEFAULT_MODEL_CHOICE;
}
