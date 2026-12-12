import { z } from "zod";

/** 内嵌浏览器：由服务端探测页面能否被嵌入，并读取标题和图标。 */
export const browserMethods = {
  "browser.probe": {
    params: z.object({ url: z.url({ protocol: /^https?$/ }) }),
    result: z.object({
      /** 重定向后的最终地址。 */
      url: z.string(),
      title: z.string().nullable(),
      favicon: z.string().nullable(),
      /** 响应头没有禁止被 iframe 嵌入。 */
      embeddable: z.boolean(),
    }),
  },
} as const;
