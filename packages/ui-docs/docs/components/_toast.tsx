import { Button } from "@pi-desktop/ui/components/button";
import { Toaster, toast } from "@pi-desktop/ui/components/toast";
import { Example } from "@ui-docs/example";

export default function ToastExample() {
  return (
    <Example>
      <Toaster />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => toast("已复制到剪贴板")}>
          默认
        </Button>
        <Button
          variant="outline"
          onClick={() => toast.success("已保存", { description: "设置会立即生效。" })}
        >
          成功
        </Button>
        <Button variant="outline" onClick={() => toast.info("有新版本可用")}>
          信息
        </Button>
        <Button variant="outline" onClick={() => toast.warning("本地服务未配置")}>
          警告
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            toast.error("连接失败", {
              description: "无法连接到本地服务。",
              action: { label: "重试", onClick: () => toast.success("已重试") },
            })
          }
        >
          错误
        </Button>
      </div>
    </Example>
  );
}
