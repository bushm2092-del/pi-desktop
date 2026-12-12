import { presentationChunkBytes, type MethodResult } from "@pi-desktop/protocol";

type Chunk = MethodResult<"files.readPresentation">;

export async function readPresentation(read: (offset: number, revision?: string) => Promise<Chunk>, signal: AbortSignal) {
  signal.throwIfAborted();
  const first = await read(0);
  signal.throwIfAborted();
  const content = new Uint8Array(first.size);
  let chunk = first;
  for (let offset = 0; ; offset += presentationChunkBytes) {
    signal.throwIfAborted();
    const bytes = Uint8Array.from(atob(chunk.content), (character) => character.charCodeAt(0));
    if (chunk.revision !== first.revision || chunk.size !== first.size || bytes.length !== Math.min(presentationChunkBytes, first.size - offset)) {
      throw new Error("Invalid presentation chunk");
    }
    content.set(bytes, offset);
    if (offset + bytes.length === first.size) return { content, revision: first.revision };
    chunk = await read(offset + presentationChunkBytes, first.revision);
  }
}
