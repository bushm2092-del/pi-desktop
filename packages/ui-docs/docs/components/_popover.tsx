import { Button } from "@pi-desktop/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverLabel,
  PopoverOption,
  PopoverTrigger,
} from "@pi-desktop/ui/components/popover";
import { Example } from "@ui-docs/example";
import { useState } from "react";

export default function PopoverExample() {
  const [mode, setMode] = useState("auto");
  return (
    <Example>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline">权限模式</Button>
        </PopoverTrigger>
        <PopoverContent className="w-64">
          <PopoverLabel>执行方式</PopoverLabel>
          <PopoverOption checked={mode === "auto"} description="自动运行安全操作" onClick={() => setMode("auto")}>
            自动
          </PopoverOption>
          <PopoverOption checked={mode === "ask"} description="每次都先询问" onClick={() => setMode("ask")}>
            询问
          </PopoverOption>
        </PopoverContent>
      </Popover>
    </Example>
  );
}
