import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { featureMethods, mcpNamePattern, skillNamePattern, type MethodParams } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@pi-desktop/ui/components/dialog";
import { Input, formControlClassName } from "@pi-desktop/ui/components/input";
import { Select } from "@pi-desktop/ui/components/select";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { useRpc } from "../../rpc/rpc-provider";
import { McpConnectionFields, readMcpConnection } from "./mcp-connection-fields";

type Context = MethodParams<"mcp.list">;
type Scope = MethodParams<"skills.add">["scope"];

export function AddIntegrationDialog({
  kind,
  context,
  projectName,
  canAddToProject,
  onAdded,
}: {
  kind: "mcp" | "skills";
  context: Context;
  projectName?: string;
  canAddToProject: boolean;
  onAdded: () => void;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const scopeId = useId();
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<Scope>("user");
  const [formError, setFormError] = useState("");
  const isMcp = kind === "mcp";
  const title = isMcp ? t`Add MCP server` : t`Add skill`;
  const save = useMutation({
    mutationFn: (
      request:
        | { method: "mcp.add"; params: MethodParams<"mcp.add"> }
        | { method: "skills.add"; params: MethodParams<"skills.add"> },
    ) => rpc.request(request.method, request.params),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: [kind] });
      if (!isMcp) void cache.invalidateQueries({ queryKey: ["composer-commands"] });
      onAdded();
      setOpen(false);
    },
  });
  const error = formError || (save.error ? errorMessage(save.error) : "");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    setFormError("");
    const form = new FormData(event.currentTarget);
    const common = { ...context, scope, name: String(form.get("name")) };
    if (isMcp) {
      const connection = readMcpConnection(form);
      if (!connection) {
        setFormError(t`Enter one NAME=value pair per line with distinct names.`);
        return;
      }
      const parsed = featureMethods["mcp.add"].params.safeParse({ ...common, connection, exposure: form.get("exposure") });
      if (parsed.success) save.mutate({ method: "mcp.add", params: parsed.data });
      else setFormError(t`Check the server name and connection fields.`);
    } else {
      const parsed = featureMethods["skills.add"].params.safeParse({
        ...common,
        description: form.get("description"),
        content: form.get("content"),
      });
      if (parsed.success) save.mutate({ method: "skills.add", params: parsed.data });
      else setFormError(t`Enter a valid name, description, and instructions for the skill.`);
    }
  }

  function changeOpen(next: boolean) {
    if (save.isPending) return;
    if (next) {
      setScope("user");
      setFormError("");
      save.reset();
    }
    setOpen(next);
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="xs" className="h-8 shrink-0 whitespace-nowrap">
          <Plus size={14} aria-hidden="true" />
          {title}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-32px)] w-[min(480px,calc(100dvw-32px))] flex-col rounded-2xl border border-subtle">
        <DialogCloseButton disabled={save.isPending} />
        <div className="border-b border-subtle px-5 py-4 pe-12">
          <DialogTitle className="text-lg font-semibold text-emphasis">{title}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-tertiary">
            {isMcp
              ? t`Connect a local command or an HTTP MCP server.`
              : t`Create a skill from a description and Markdown instructions.`}
          </DialogDescription>
        </div>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <fieldset
            className="grid min-h-0 min-w-0 gap-3.5 overflow-y-auto px-5 py-4"
            disabled={save.isPending}
          >
            <div className="grid gap-1.5 text-sm">
              <label htmlFor={scopeId}>{t`Save to`}</label>
              <Select
                id={scopeId}
                value={scope}
                onValueChange={(value) => setScope(value as Scope)}
                options={[
                  { value: "user", label: t`User (all projects)` },
                  {
                    value: "project",
                    label: projectName ? t`Project: ${projectName}` : t`Current project`,
                    disabled: !canAddToProject,
                  },
                ]}
              />
            </div>
            <label className="grid gap-1.5 text-sm">
              {isMcp ? t`Server name` : t`Skill name`}
              <Input
                name="name"
                required
                maxLength={64}
                pattern={isMcp ? mcpNamePattern : skillNamePattern}
                autoComplete="off"
                spellCheck={false}
              />
              <span className="text-xs text-tertiary">
                {isMcp
                  ? t`Use letters, numbers, hyphens, or underscores.`
                  : t`Use lowercase letters, numbers, and single hyphens.`}
              </span>
            </label>
            {isMcp ? (
              <McpConnectionFields />
            ) : (
              <>
                <label className="grid gap-1.5 text-sm">
                  {t`Description`}
                  <Input
                    name="description"
                    required
                    maxLength={1024}
                    placeholder={t`When should Pi use this skill?`}
                  />
                </label>
                <label className="grid gap-1.5 text-sm">
                  {t`Instructions (Markdown)`}
                  <textarea
                    name="content"
                    required
                    rows={6}
                    maxLength={256000}
                    className={formControlClassName({}, "h-auto min-h-28 resize-y py-2 font-mono")}
                  />
                </label>
              </>
            )}
            {error ? (
              <Alert variant="danger">
                {error}
              </Alert>
            ) : null}
          </fieldset>
          <div className="flex justify-end gap-2 border-t border-subtle px-5 py-3">
            <Button
              onClick={() => changeOpen(false)}
              disabled={save.isPending}
            >{t`Cancel`}</Button>
            <Button
              variant="solid"
              color="primary"
              type="submit"
              disabled={save.isPending || (scope === "project" && !canAddToProject)}
            >
              {save.isPending ? t`Adding…` : t`Add`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
