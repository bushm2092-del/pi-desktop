import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { Example } from "@ui-docs/example";
import { useState } from "react";

export default function AlertExample() {
  const [visible, setVisible] = useState(true);
  return (
    <Example>
      <div className="flex w-full max-w-xl flex-col gap-3">
        <Alert title="默认提示">用于中性的说明信息。</Alert>
        <Alert variant="info" title="有新版本可用">
          重启应用即可完成更新。
        </Alert>
        <Alert variant="success" title="已保存">
          设置会立即生效。
        </Alert>
        <Alert variant="warning" title="本地服务未配置">
          请从仓库根目录运行 pnpm dev。
        </Alert>
        <Alert
          variant="danger"
          title="连接失败"
          action={
            <Button variant="outline" size="sm">
              重试
            </Button>
          }
        >
          无法连接到本地服务。
        </Alert>
        {visible ? (
          <Alert variant="info" onDismiss={() => setVisible(false)}>
            只有说明文字，可以关闭。
          </Alert>
        ) : null}
      </div>
    </Example>
  );
}
