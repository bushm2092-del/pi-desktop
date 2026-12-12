import { Input } from "@pi-desktop/ui/components/input";
import { Example } from "@ui-docs/example";

export default function InputExample() {
  return (
    <Example>
      <label className="grid w-full max-w-72 gap-1.5 text-sm">
        显示名称
        <Input placeholder="输入显示名称" />
      </label>
      <label className="grid w-full max-w-72 gap-1.5 text-sm">
        API 密钥
        <Input type="password" autoComplete="off" placeholder="输入 API 密钥" />
      </label>
      <label className="grid w-full max-w-72 gap-1.5 text-sm">
        API 地址
        <Input type="url" defaultValue="https://api.example.com/v1" disabled />
      </label>
    </Example>
  );
}
