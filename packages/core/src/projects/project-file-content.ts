import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { mkdtemp, open, rename, rm } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { maxFileEditBytes, maxPresentationBytes, presentationChunkBytes } from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import { projectPath } from "./project-files.js";

const maxImageBytes = 700 * 1024;
const safeOpenFlags = constants.O_NOFOLLOW | constants.O_NONBLOCK;
const imageMime = new Map<string, "image/png" | "image/jpeg" | "image/gif" | "image/webp">([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".gif", "image/gif"],
  [".webp", "image/webp"],
]);
const pendingWrites = new Map<string, Promise<unknown>>();
const revisionOf = (content: Buffer) => createHash("sha256").update(content).digest("hex");
const changed = () => new CoreError("Conflict", "文件已在磁盘上更改", "fileChanged");
const unsupported = () => new CoreError("Conflict", "此文件不支持文本编辑", "fileEditUnsupported");
const saveFailed = () => new CoreError("Conflict", "无法保存此文件", "fileSaveFailed");

function isEditableText(data: Buffer, content: string) {
  // A lossless UTF-8 round trip also rules out invalid byte sequences.
  return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(content) && data.equals(Buffer.from(content));
}

async function readContent(path: string, limit: number, forWrite = false) {
  const flags = (forWrite ? constants.O_RDWR : constants.O_RDONLY) | safeOpenFlags;
  const file = await open(path, flags).catch(() => {
    if (forWrite) throw saveFailed();
    throw new CoreError("NotFound", "文件不存在或无法读取", "fileUnreadable");
  });
  try {
    const stat = await file.stat();
    if (!stat.isFile()) {
      if (forWrite) throw unsupported();
      throw new CoreError("Conflict", "只能预览普通文件", "filePreviewType");
    }
    const buffer = Buffer.alloc(Math.min(stat.size, limit + 1));
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await file.read(buffer, length, buffer.length - length, length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    return { data: buffer.subarray(0, Math.min(length, limit)), stat, truncated: stat.size > limit };
  } finally {
    await file.close();
  }
}

export async function readProjectFile(root: string, path: string) {
  const filePath = await projectPath(root, path);
  const image = imageMime.get(extname(filePath).toLowerCase());
  const { data, truncated } = await readContent(filePath, image ? maxImageBytes : maxFileEditBytes);
  if (image) {
    if (truncated) throw new CoreError("Conflict", "图片太大，无法在此预览", "filePreviewImageTooLarge");
    return { content: data.toString("base64"), image, truncated: false };
  }
  if (data.includes(0)) throw new CoreError("Conflict", "此文件不支持文本预览", "filePreviewBinary");
  const content = data.toString("utf8");
  return {
    content,
    truncated,
    revision: !truncated && isEditableText(data, content) ? revisionOf(data) : undefined,
  };
}

export async function readProjectPresentation(root: string, path: string, offset: number, expected?: string) {
  if (extname(path).toLowerCase() !== ".pptx") throw new CoreError("Conflict", "不是 PowerPoint 演示文稿", "filePreviewType");
  const file = await open(await projectPath(root, path), constants.O_RDONLY | safeOpenFlags).catch(() => {
    throw new CoreError("NotFound", "文件不存在或无法读取", "fileUnreadable");
  });
  try {
    const stat = await file.stat({ bigint: true });
    const version = (value: typeof stat) => createHash("sha256")
      .update(`${value.dev}:${value.ino}:${value.size}:${value.mtimeNs}:${value.ctimeNs}`).digest("hex");
    const revision = version(stat);
    if (expected && revision !== expected) throw changed();
    if (!stat.isFile() || stat.size === 0n) throw new CoreError("Conflict", "无法预览此演示文稿", "filePreviewType");
    if (stat.size > BigInt(maxPresentationBytes)) throw new CoreError("Conflict", "演示文稿太大", "presentationTooLarge");
    const size = Number(stat.size);
    if (offset >= size || (offset > 0 && !expected)) throw changed();
    const data = Buffer.alloc(Math.min(size - offset, presentationChunkBytes));
    let length = 0;
    while (length < data.length) {
      const { bytesRead } = await file.read(data, length, data.length - length, offset + length);
      if (!bytesRead) throw changed();
      length += bytesRead;
    }
    if (version(await file.stat({ bigint: true })) !== revision) throw changed();
    return { content: data.toString("base64"), size, revision };
  } finally {
    await file.close();
  }
}

export async function writeProjectFile(root: string, path: string, content: string, revision: string) {
  const bytes = Buffer.from(content);
  if (bytes.length > maxFileEditBytes)
    throw new CoreError("Conflict", "文件太大，无法在此编辑", "fileEditTooLarge");
  if (!isEditableText(bytes, content)) throw unsupported();
  const filePath = await projectPath(root, path);
  if (imageMime.has(extname(filePath).toLowerCase())) throw unsupported();

  const write = async () => {
    if ((await projectPath(root, path)) !== filePath) throw changed();
    const original = await readContent(filePath, maxFileEditBytes, true);
    if (original.truncated || !isEditableText(original.data, original.data.toString("utf8")))
      throw unsupported();
    const current = revisionOf(original.data);
    const next = revisionOf(bytes);
    if (current === next) return { revision: next };
    if (current !== revision) throw changed();

    const directory = await mkdtemp(join(dirname(filePath), ".pi-save-")).catch(() => {
      throw saveFailed();
    });
    try {
      const temporary = join(directory, "content");
      const file = await open(temporary, "wx", 0o600);
      try {
        await file.writeFile(bytes);
        await file.chmod(original.stat.mode & 0o777);
        await file.sync();
      } finally {
        await file.close();
      }
      if ((await projectPath(root, path)) !== filePath) throw changed();
      const latest = await readContent(filePath, maxFileEditBytes, true);
      if (
        latest.truncated ||
        latest.stat.ino !== original.stat.ino ||
        latest.stat.dev !== original.stat.dev ||
        latest.stat.mode !== original.stat.mode ||
        revisionOf(latest.data) !== current
      )
        throw changed();
      await rename(temporary, filePath);
      return { revision: next };
    } catch (error) {
      if (error instanceof CoreError) throw error;
      throw saveFailed();
    } finally {
      await rm(directory, { recursive: true, force: true }).catch(() => {});
    }
  };
  const previous = pendingWrites.get(filePath);
  const pending = previous ? previous.then(write, write) : write();
  pendingWrites.set(filePath, pending);
  try {
    return await pending;
  } finally {
    if (pendingWrites.get(filePath) === pending) pendingWrites.delete(filePath);
  }
}
