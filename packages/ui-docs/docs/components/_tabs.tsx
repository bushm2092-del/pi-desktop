import { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger } from "@pi-desktop/ui/components/tabs";
import { Example } from "@ui-docs/example";

export default function TabsExample() {
  return (
    <Example>
      <Tabs defaultValue="mcp" className="w-full max-w-80">
        <TabsList aria-label="集成类型">
          <TabsTrigger value="mcp">
            MCP
            <TabsCount>1</TabsCount>
          </TabsTrigger>
          <TabsTrigger value="skills">
            技能
            <TabsCount>11</TabsCount>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="mcp" className="pt-3 text-sm text-secondary">
          MCP 设置内容
        </TabsContent>
        <TabsContent value="skills" className="pt-3 text-sm text-secondary">
          技能设置内容
        </TabsContent>
      </Tabs>
    </Example>
  );
}
