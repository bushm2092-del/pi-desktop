import { resetBoardView } from "../session-board/board-view";
import { useComposerOptions } from "../composer/composer-options";
import { useRightPanelStore } from "../right-panel/store";
import { forgetWorkspaceConnection } from "../rpc/workspaces";
import { HOME_DRAFT_KEY, useWorkspaceStore } from "../workspace/store";
import { rememberMobileHost, remoteHostKey, useRemoteHosts, type RemoteHost } from "./remote-hosts";

type WorkspaceState = ReturnType<typeof useWorkspaceStore.getState>;
type WorkspaceDrafts = Pick<
  WorkspaceState,
  "drafts" | "draftImages" | "draftProjectId" | "draftModelChoices"
>;
type ComposerReferences = ReturnType<typeof useComposerOptions.getState>["references"];
const drafts = new Map<string | null, WorkspaceDrafts>();
const references = new Map<string | null, ComposerReferences>();

export function switchWorkspace(host: RemoteHost | null) {
  const { activeKey, revision } = useRemoteHosts.getState();
  const key = host ? remoteHostKey(host) : null;
  if (activeKey === key) return;

  const current = useWorkspaceStore.getState();
  drafts.set(activeKey, {
    drafts: current.drafts,
    draftImages: current.draftImages,
    draftProjectId: current.draftProjectId,
    draftModelChoices: current.draftModelChoices,
  });
  references.set(activeKey, useComposerOptions.getState().references);
  const next = drafts.get(key);

  resetBoardView();
  rememberMobileHost(key);
  useRemoteHosts.setState({ activeKey: key, revision: revision + 1 });
  useWorkspaceStore.setState({
    activeThreadId: null,
    boardOpen: false,
    backHistory: [],
    forwardHistory: [],
    draftProjectId: next?.draftProjectId ?? null,
    drafts: { ...next?.drafts, [HOME_DRAFT_KEY]: current.drafts[HOME_DRAFT_KEY] ?? "" },
    draftImages: { ...next?.draftImages, [HOME_DRAFT_KEY]: current.draftImages[HOME_DRAFT_KEY] ?? [] },
    draftModelChoices: next?.draftModelChoices ?? {},
    modelChoices: {},
    readingPositions: {},
    expandedProjects: {},
    fullyShownProjects: {},
    createProjectOpen: false,
    editingProjectId: null,
    removingProjectId: null,
    searchOpen: false,
  });
  useComposerOptions.setState({ references: references.get(key) ?? {} });
  useRightPanelStore.getState().reset();
}

export function removeWorkspace(host: RemoteHost) {
  const key = remoteHostKey(host);
  const state = useRemoteHosts.getState();
  state.removeHost(key);
  if (state.activeKey === key) switchWorkspace(null);
  forgetWorkspaceConnection(key);
  drafts.delete(key);
  references.delete(key);
}
