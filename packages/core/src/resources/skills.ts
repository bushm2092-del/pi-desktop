import { mkdir, rename, rm, rmdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CONFIG_DIR_NAME, getAgentDir, type Skill } from "@earendil-works/pi-coding-agent";
import type { MethodParams } from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import type { SkillPolicyRepository, SkillScope } from "../repository.js";
import { sessionResources, sessionSettings } from "../sessions/pi-sessions.js";

interface SkillContext {
  cwd: string;
  projectId: string | null;
  projectTrusted: boolean;
}

function scopeOf(skill: Skill): SkillScope {
  return skill.sourceInfo.scope === "project" ? "project" : "user";
}

function scopedResources(cwd: string, projectId: string | null, override?: Parameters<typeof sessionResources>[3]) {
  return sessionResources(cwd, sessionSettings(cwd, projectId !== null), [], override);
}

type NewSkill = Pick<MethodParams<"skills.add">, "scope" | "name" | "description" | "content">;

function duplicateSkill() {
  return new CoreError("Conflict", "同名技能已存在", "skillAlreadyExists");
}

export class Skills {
  constructor(private readonly policy: SkillPolicyRepository) {}

  async commands({ cwd, projectId }: SkillContext) {
    const { settingsManager, resourceLoader } = scopedResources(cwd, projectId, this.createOverride(projectId));
    await resourceLoader.reload();
    const prompts = resourceLoader.getPrompts().prompts
      .filter(({ sourceInfo }) => projectId !== null || sourceInfo.scope !== "project")
      .map(({ name, description, argumentHint }) => ({ name, description, argumentHint }));
    const skills = settingsManager.getEnableSkillCommands()
      ? resourceLoader.getSkills().skills.map(({ name, description }) => ({ name: `skill:${name}`, description }))
      : [];
    return [...skills, ...prompts];
  }

  async list({ cwd, projectId, projectTrusted }: SkillContext) {
    const { resourceLoader } = scopedResources(cwd, projectId);
    await resourceLoader.reload();
    const { skills, diagnostics } = resourceLoader.getSkills();
    const disabled = {
      user: this.policy.getDisabled("user", projectId),
      project: projectId ? this.policy.getDisabled("project", projectId) : new Set<string>(),
    };
    return {
      skills: skills
        .filter((skill) => projectId !== null || scopeOf(skill) === "user")
        .map((skill) => {
          const scope = scopeOf(skill);
          return {
            name: skill.name,
            description: skill.description,
            scope,
            enabled: !disabled[scope].has(skill.name),
            filePath: skill.filePath,
            disableModelInvocation: skill.disableModelInvocation,
          };
        }),
      diagnostics: diagnostics.map(({ message }) => message),
      projectTrusted,
    };
  }

  async add({ cwd, projectId }: SkillContext, { scope, name, description, content }: NewSkill) {
    const project = scope === "project";
    const { resourceLoader } = scopedResources(cwd, project ? projectId : null);
    await resourceLoader.reload();
    if (resourceLoader.getSkills().skills.some((skill) => skill.name === name)) throw duplicateSkill();

    const root = join(project ? join(cwd, CONFIG_DIR_NAME) : getAgentDir(), "skills");
    const directory = join(root, name);
    const draft = join(directory, ".SKILL.md.tmp");
    const document = `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\n---\n\n${content}`;
    let created = false;
    try {
      await mkdir(root, { recursive: true });
      await mkdir(directory);
      created = true;
      await writeFile(draft, document.endsWith("\n") ? document : `${document}\n`, { flag: "wx" });
      await rename(draft, join(directory, "SKILL.md"));
    } catch (error) {
      if (!created && (error as NodeJS.ErrnoException).code === "EEXIST") throw duplicateSkill();
      if (created) {
        await rm(draft, { force: true }).catch(() => {});
        await rmdir(directory).catch(() => {});
      }
      const problem = new CoreError("Conflict", "无法保存技能", "skillSaveFailed");
      problem.cause = error;
      throw problem;
    }
  }

  async setEnabled({
    cwd,
    projectId,
    name,
    enabled,
  }: Omit<SkillContext, "projectTrusted"> & { name: string; enabled: boolean }) {
    const { resourceLoader } = scopedResources(cwd, projectId);
    await resourceLoader.reload();
    const skill = resourceLoader
      .getSkills()
      .skills.find(
        (candidate) => candidate.name === name && (projectId !== null || scopeOf(candidate) === "user"),
      );
    if (!skill) throw new CoreError("NotFound", "技能不存在或当前项目未受信任", "skillNotFound");
    const scope = scopeOf(skill);
    if (scope === "project" && !projectId) throw new CoreError("Conflict", "缺少项目上下文", "projectContextMissing");
    this.policy.setEnabled(scope, projectId, name, enabled);
  }

  async resolveReferences(cwd: string, projectId: string | null, names: ReadonlySet<string>) {
    const { resourceLoader, settingsManager } = scopedResources(cwd, projectId);
    await resourceLoader.reload();
    const skills = new Map<string, Skill>();
    for (const skill of resourceLoader.getSkills().skills) {
      const scope = scopeOf(skill);
      if (!names.has(skill.name) || (scope === "project" && projectId === null)) continue;
      if (this.policy.getDisabled(scope, projectId).has(skill.name)) {
        throw new CoreError("Conflict", "该技能已停用，请在设置中重新启用", "skillDisabled");
      }
      if (settingsManager.getEnableSkillCommands()) skills.set(skill.name, skill);
    }
    return skills;
  }

  createOverride(projectId: string | null) {
    const disabled = {
      user: this.policy.getDisabled("user", projectId),
      project: projectId ? this.policy.getDisabled("project", projectId) : new Set<string>(),
    };
    return (base: ReturnType<ReturnType<typeof sessionResources>["resourceLoader"]["getSkills"]>) => ({
      skills: base.skills.filter((skill) => {
        const scope = scopeOf(skill);
        return (projectId !== null || scope === "user") && !disabled[scope].has(skill.name);
      }),
      diagnostics: base.diagnostics,
    });
  }
}
