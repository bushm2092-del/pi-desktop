import { realpath, stat } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { CoreError } from "../errors.js";
import type { ProjectPatch, ProjectRepository } from "../repository.js";

export class Projects {
  constructor(private readonly repository: ProjectRepository) {}

  list() {
    return this.repository.listProjects();
  }

  require(id: string) {
    const project = this.repository.getProject(id);
    if (!project) throw new CoreError("NotFound", "项目不存在", "projectNotFound");
    return project;
  }

  async create(name: string, path: string) {
    const directory = await resolveDirectory(path);
    const project = this.repository.createProject(name, directory);
    if (!project) throw new CoreError("Conflict", "此目录已登记为项目", "projectDirectoryInUse");
    return project;
  }

  update(id: string, patch: ProjectPatch) {
    this.require(id);
    return this.repository.updateProject(id, patch);
  }

  remove(id: string) {
    this.require(id);
    this.repository.removeProject(id);
  }

  reorder(ids: readonly string[]) {
    ids.forEach((id) => this.require(id));
    this.repository.reorderProjects([...new Set(ids)]);
  }

  partitions() {
    return this.repository.listPartitions();
  }
}

async function resolveDirectory(path: string) {
  if (!isAbsolute(path)) throw new CoreError("InvalidDirectory", "请输入本机目录的绝对路径", "projectDirectoryNotAbsolute");
  const directory = await realpath(path).catch(() => undefined);
  if (!directory || !(await stat(directory).catch(() => undefined))?.isDirectory()) {
    throw new CoreError("InvalidDirectory", "目录不存在或无法访问", "projectDirectoryUnavailable");
  }
  return directory;
}
