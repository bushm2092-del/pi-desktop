import type { MethodResult } from "@pi-desktop/protocol";

export type ConnectionCapabilities = MethodResult<"system.initialize">;
export type ConnectionStatus =
  | { phase: "initial" | "connected" }
  | { phase: "reconnecting"; attempt: number }
  | { phase: "error"; error: Error };

export interface Transport {
  send(frame: string): Promise<void>;
  ready(): Promise<ConnectionCapabilities>;
  getConnectionStatus(): ConnectionStatus;
  subscribeConnectionStatus(handler: () => void): () => void;
  onMessage(handler: (frame: string) => void): void;
  onDisconnect(handler: (error: Error) => void): void;
  onReconnect(handler: () => void): () => void;
  close(): void;
}
