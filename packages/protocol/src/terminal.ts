import { z } from "zod";

export const maxTerminalInputBytes = 64 * 1024;
const terminalId = z.string().min(1);
const dimension = z.number().int().min(1).max(1000);

/** 内嵌终端的请求：每个终端只属于创建它的连接。 */
export const terminalMethods = {
  "terminal.open": {
    params: z.object({
      /** 传入会话时，服务端使用该会话保存的工作目录。 */
      threadId: z.string().min(1).optional(),
      projectId: z.string().nullable().optional(),
      cwd: z.string().min(1).optional(),
      cols: dimension.optional(),
      rows: dimension.optional(),
    }),
    result: z.object({ terminalId, cwd: z.string() }),
  },
  "terminal.input": {
    params: z.object({ terminalId, data: z.string().max(maxTerminalInputBytes) }),
    result: z.object({}),
  },
  "terminal.resize": {
    params: z.object({ terminalId, cols: dimension, rows: dimension }),
    result: z.object({}),
  },
  "terminal.close": { params: z.object({ terminalId }), result: z.object({}) },
} as const;

/** 终端的服务端推送，只发给终端所属连接。 */
export const terminalNotifications = {
  "terminal.output": z.object({ terminalId, data: z.string() }),
  "terminal.exit": z.object({ terminalId, exitCode: z.number().int().nullable() }),
} as const;
