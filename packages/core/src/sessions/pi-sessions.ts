import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import {
  DefaultResourceLoader,
  getAgentDir,
  ProjectTrustStore,
  SessionManager,
  SettingsManager,
  type ExtensionFactory,
  type ResourceLoader,
} from "@earendil-works/pi-coding-agent";
import type { SessionRecord } from "../repository.js";

type SkillsOverride = (
  base: ReturnType<ResourceLoader["getSkills"]>,
) => ReturnType<ResourceLoader["getSkills"]>;

export function openSession(record: SessionRecord) {
  const directory = sessionDirectory(record.cwd, record.projectId !== null);
  return record.sessionFile
    ? SessionManager.open(record.sessionFile, directory, record.cwd)
    : SessionManager.create(record.cwd, directory);
}

export function listSessions(cwd: string, allowProject: boolean) {
  return SessionManager.list(cwd, sessionDirectory(cwd, allowProject));
}

export function readSession(record: SessionRecord) {
  return record.sessionFile && existsSync(record.sessionFile) ? openSession(record) : undefined;
}

export function sessionSnapshot(record: SessionRecord) {
  const source = readSession(record);
  const header = source?.getHeader();
  const snapshot = SessionManager.inMemory(
    record.cwd,
    undefined,
    source && header ? [header, ...source.getEntries()] : undefined,
  );
  const leaf = source?.getLeafId();
  if (leaf) snapshot.branch(leaf);
  return snapshot;
}

export function sessionResources(
  cwd: string,
  settingsManager: SettingsManager,
  extensionFactories: ExtensionFactory[] = [],
  skillsOverride?: SkillsOverride,
) {
  const agentDir = getAgentDir();
  // Package installation and extension loading are outside the first release.
  const resourceSettings = SettingsManager.fromStorage(
    {
      withLock(scope, read) {
        const settings =
          scope === "global" ? settingsManager.getGlobalSettings() : settingsManager.getProjectSettings();
        read(JSON.stringify({ ...settings, packages: [] }));
      },
    },
    { projectTrusted: settingsManager.isProjectTrusted() },
  );
  return {
    settingsManager,
    resourceLoader: new DefaultResourceLoader({
      cwd,
      agentDir,
      settingsManager: resourceSettings,
      noExtensions: true,
      extensionFactories,
      skillsOverride,
    }),
  };
}

export function sessionSettings(cwd: string, allowProject = true) {
  const agentDir = getAgentDir();
  const settings = SettingsManager.create(cwd, agentDir, { projectTrusted: false });
  if (!allowProject) return settings;
  const decision = new ProjectTrustStore(agentDir).get(cwd);
  const defaultTrust = settings.getGlobalSettings().defaultProjectTrust ?? "always";
  settings.setProjectTrusted(decision ?? (defaultTrust === "always"));
  return settings;
}

export function projectTrust(cwd: string, trusted?: boolean) {
  if (trusted !== undefined) new ProjectTrustStore(getAgentDir()).set(cwd, trusted);
  return { cwd, trusted: sessionSettings(cwd).isProjectTrusted() };
}

function sessionDirectory(cwd: string, allowProject: boolean) {
  const directory = process.env.PI_CODING_AGENT_SESSION_DIR || sessionSettings(cwd, allowProject).getSessionDir();
  if (!directory) return;
  return directory.startsWith("~/") ? resolve(homedir(), directory.slice(2)) : resolve(cwd, directory);
}
