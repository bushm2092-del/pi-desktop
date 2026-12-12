import { Select } from "@pi-desktop/ui/components/select";
import { Example } from "@ui-docs/example";

export default function SelectExample() {
  return (
    <Example>
      <label className="grid w-full max-w-72 gap-1.5 text-sm">
        主题
        <Select
          aria-label="主题"
          defaultValue="system"
          options={[
            { value: "system", label: "跟随系统" },
            { value: "light", label: "浅色" },
            { value: "dark", label: "深色" },
          ]}
        />
      </label>
    </Example>
  );
}
