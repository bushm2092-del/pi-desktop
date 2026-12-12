import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useRpc } from "../../rpc/rpc-provider";
import { useRightPanelStore } from "../store";

/** 向后端探测当前页面：回填标签标题和图标，并判断能否被 iframe 嵌入。 */
export function usePageProbe(tabId: string, url: string | undefined, reloadKey: number) {
  const rpc = useRpc();
  const setBrowserMeta = useRightPanelStore((state) => state.setBrowserMeta);
  const probe = useQuery({
    queryKey: ["browser", "probe", url, reloadKey],
    queryFn: () => rpc.request("browser.probe", { url: url! }),
    enabled: Boolean(url),
    staleTime: 0,
    gcTime: 0,
  });

  useEffect(() => {
    if (!probe.data) return;
    setBrowserMeta(tabId, { title: probe.data.title ?? undefined, favicon: probe.data.favicon });
  }, [probe.data, setBrowserMeta, tabId]);

  return { blocked: probe.data?.embeddable === false, finalUrl: probe.data?.url };
}
