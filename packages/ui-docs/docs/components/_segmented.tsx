import { Segmented } from "@pi-desktop/ui/components/segmented";
import { Example } from "@ui-docs/example";
import { useState } from "react";

export default function SegmentedExample() {
  const [theme, setTheme] = useState("system");
  return (
    <Example>
      <Segmented
        label="主题"
        value={theme}
        onValueChange={setTheme}
        options={[
          { value: "light", label: "浅色" },
          { value: "dark", label: "深色" },
          { value: "system", label: "跟随系统" },
        ]}
      />
    </Example>
  );
}
