import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger } from "@pi-desktop/ui/components/tabs";
import { useProjects } from "../../projects/queries";
import { useTerminalProjectId } from "../../right-panel/use-terminal-project";
import { useWorkspaceStore } from "../../workspace/store";
import { AddIntegrationDialog } from "./add-integration-dialog";
import { StatusNotice } from "./integration-ui";
import { McpSettings } from "./mcp-settings";
import { useDiscoveredSkills, useMcpServers } from "./queries";
import { SkillSettings } from "./skill-settings";

type IntegrationTab = "mcp" | "skills";

const emptyQueries: Record<IntegrationTab, string> = { mcp: "", skills: "" };

export function IntegrationsPanel() {
  const { t } = useLingui();
  const projectId = useTerminalProjectId();
  const activeThreadId = useWorkspaceStore((state) => state.activeThreadId);
  const threadId = activeThreadId ?? undefined;
  const [tab, setTab] = useState<IntegrationTab>("mcp");
  const [queries, setQueries] = useState(emptyQueries);
  const { data: projects } = useProjects();
  const project = projects?.find(({ id }) => id === projectId);
  const context = { projectId, threadId };
  const mcp = useMcpServers(projectId, threadId);
  const skills = useDiscoveredSkills(projectId, threadId);
  const searchLabel = tab === "mcp" ? t`Search MCP servers` : t`Search skills`;
  const trusted = (tab === "mcp" ? mcp.data : skills.data)?.projectTrusted;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {projectId && trusted === false ? (
        <StatusNotice tone="warning">
          {t`This project is untrusted. Only user integrations are available.`}
        </StatusNotice>
      ) : null}
      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as IntegrationTab)}
        className="mt-2 flex min-h-0 flex-1 flex-col"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 max-[720px]:flex-col max-[720px]:items-stretch">
          <TabsList aria-label={t`Integration type`}>
            <TabsTrigger value="mcp">
              MCP
              {mcp.data ? <TabsCount>{mcp.data.servers.length}</TabsCount> : null}
            </TabsTrigger>
            <TabsTrigger value="skills">
              {t`Skills`}
              {skills.data ? <TabsCount>{skills.data.skills.length}</TabsCount> : null}
            </TabsTrigger>
          </TabsList>
          <div className="flex min-w-0 items-center gap-2">
            <SearchInput
              label={searchLabel}
              placeholder={searchLabel}
              value={queries[tab]}
              onChange={(event) =>
                setQueries((current) => ({
                  ...current,
                  [tab]: event.target.value,
                }))
              }
              className="h-8 w-56 max-w-full rounded-[10px] px-2.5 max-[720px]:w-full"
            />
            <AddIntegrationDialog
              key={`${tab}:${projectId}:${threadId}`}
              kind={tab}
              context={context}
              projectName={project?.name}
              canAddToProject={projectId !== null && trusted === true}
              onAdded={() => setQueries((current) => ({ ...current, [tab]: "" }))}
            />
          </div>
        </div>
        <TabsContent
          value="mcp"
          tabIndex={-1}
          className="mt-4 min-h-0 flex-1 overflow-y-auto pe-1 [scrollbar-gutter:stable]"
        >
          <McpSettings context={context} search={queries.mcp} query={mcp} />
        </TabsContent>
        <TabsContent
          value="skills"
          tabIndex={-1}
          className="mt-4 min-h-0 flex-1 overflow-y-auto pe-1 [scrollbar-gutter:stable]"
        >
          <SkillSettings projectId={projectId} threadId={threadId} search={queries.skills} query={skills} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
