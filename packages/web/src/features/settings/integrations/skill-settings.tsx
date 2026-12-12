import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { useMutation, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import type { MethodResult } from "@pi-desktop/protocol";
import {
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@pi-desktop/ui/components/dialog";
import { Button } from "@pi-desktop/ui/components/button";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { MoreIcon } from "@pi-desktop/ui/components/icons";
import { cn } from "@pi-desktop/ui/lib/utils";
import { useRpc } from "../../rpc/rpc-provider";
import { Switch } from "../settings-controls";
import { EmptyState, NoMatches, PageError, RowsSkeleton, StatusNotice } from "./integration-ui";
import { skillsQueryKey } from "./queries";

type SkillList = MethodResult<"skills.list">;
type Skill = SkillList["skills"][number];

export function SkillSettings({
  projectId,
  threadId,
  search,
  query,
}: {
  projectId: string | null;
  threadId?: string;
  search: string;
  query: UseQueryResult<SkillList, Error>;
}) {
  const { t } = useLingui();
  const term = search.trim().toLowerCase();
  const skills =
    query.data?.skills.filter((skill) => `${skill.name} ${skill.description}`.toLowerCase().includes(term)) ??
    [];

  if (query.isPending) return <RowsSkeleton variant="skills" />;
  if (query.isError && !query.data)
    return <PageError message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;

  return (
    <div className="flex flex-col gap-3">
      {query.isError && query.data ? (
        <StatusNotice tone="warning">{t`Could not reload skills: ${errorMessage(query.error)}`}</StatusNotice>
      ) : null}
      {query.data?.skills.length === 0 ? (
        <EmptyState
          description={
            projectId ? t`There are no skills in the user or current project Skills directories yet.` : t`There are no skills in the user Skills directory yet.`
          }
        />
      ) : term && skills.length === 0 ? (
        <NoMatches>{t`No matching skills`}</NoMatches>
      ) : skills.length ? (
        <ul className="flex flex-col gap-2">
          {skills.map((skill) => (
            <SkillRow
              key={`${skill.scope}:${skill.name}`}
              projectId={projectId}
              threadId={threadId}
              skill={skill}
            />
          ))}
        </ul>
      ) : null}
      {query.data?.diagnostics.length ? (
        <section aria-labelledby="skill-diagnostics" className="border-t border-subtle pt-3">
          <h3 id="skill-diagnostics" className="text-xs font-medium text-default">
            {t`Diagnostics`}
          </h3>
          <ul className="mt-1.5 space-y-1 text-xs leading-5 text-tertiary">
            {query.data.diagnostics.map((diagnostic, index) => (
              <li key={`${index}:${diagnostic}`}>{diagnostic}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function SkillRow({
  projectId,
  threadId,
  skill,
}: {
  projectId: string | null;
  threadId?: string;
  skill: Skill;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const queryKey = skillsQueryKey(projectId, threadId);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const change = useMutation<
    MethodResult<"skills.setEnabled">,
    Error,
    { enabled: boolean },
    { previous?: SkillList }
  >({
    mutationFn: ({ enabled }) =>
      rpc.request("skills.setEnabled", {
        projectId,
        threadId,
        name: skill.name,
        enabled,
      }),
    onMutate: async ({ enabled }) => {
      await cache.cancelQueries({ queryKey });
      const previous = cache.getQueryData<SkillList>(queryKey);
      cache.setQueryData<SkillList>(queryKey, (current) =>
        current
          ? {
              ...current,
              skills: current.skills.map((item) =>
                item.scope === skill.scope && item.name === skill.name ? { ...item, enabled } : item,
              ),
            }
          : current,
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) cache.setQueryData(queryKey, context.previous);
    },
    onSettled: () => {
      void cache.invalidateQueries({ queryKey: ["skills"] });
    },
  });
  const pending = change.isPending;
  const enabled = change.variables && pending ? change.variables.enabled : skill.enabled;

  return (
    <li>
      <div className="group flex min-h-[60px] items-center gap-2 rounded-2xl border border-subtle bg-surface-secondary p-2 transition-colors hover:bg-secondary-ghost-hover motion-reduce:transition-none">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={t`View details for ${skill.name}`}
          aria-haspopup="dialog"
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen(true)}
        >
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full border border-subtle text-tertiary",
              !enabled && "opacity-60",
            )}
          >
            <BookOpen size={18} strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-medium text-default">{skill.name}</span>
              {!enabled && !pending ? (
                <span className="shrink-0 rounded-full bg-secondary-ghost-hover px-1.5 py-0.5 text-xs text-tertiary">
                  {t`Disabled`}
                </span>
              ) : null}
              {pending ? <span className="shrink-0 text-xs text-tertiary">{t`Updating…`}</span> : null}
            </span>
            <span className="block truncate text-xs leading-5 text-tertiary" title={skill.description}>
              {skill.description}
            </span>
          </span>
        </button>
        <span className="w-8 shrink-0 text-center text-sm text-tertiary">
          {skill.scope === "project" ? t`Project` : t`User`}
        </span>
        <IconButton
          variant="transparent"
          size="xs"
          className="size-7 shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100"
          aria-label={t`More actions for ${skill.name}`}
          aria-haspopup="dialog"
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen(true)}
        >
          <MoreIcon />
        </IconButton>
        <Switch
          size="compact"
          label={enabled ? t`Disable skill ${skill.name}` : t`Enable skill ${skill.name}`}
          checked={enabled}
          disabled={pending}
          onChange={(next) => change.mutate({ enabled: next })}
        />
      </div>
      {change.error ? (
        <p role="alert" className="px-2 pt-1 text-xs text-(--color-text-danger)">
          {errorMessage(change.error)}
        </p>
      ) : null}
      <SkillDetails skill={skill} enabled={enabled} open={detailsOpen} onOpenChange={setDetailsOpen} />
    </li>
  );
}

function SkillDetails({
  skill,
  enabled,
  open,
  onOpenChange,
}: {
  skill: Skill;
  enabled: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLingui();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(520px,calc(100dvw-32px))]">
        <div className="max-h-[min(70dvh,560px)] overflow-y-auto p-6">
          <DialogTitle className="pe-8 text-lg font-medium text-emphasis">{skill.name}</DialogTitle>
          <DialogDescription className="mt-1 text-sm leading-5 text-secondary">
            {skill.description}
          </DialogDescription>
          <dl className="mt-5 grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-3 border-t border-subtle pt-4 text-sm">
            <dt className="text-tertiary">{t`Source`}</dt>
            <dd className="text-default">{skill.scope === "project" ? t`Project` : t`User`}</dd>
            <dt className="text-tertiary">{t`Status`}</dt>
            <dd className="text-default">{enabled ? t`Enabled` : t`Disabled`}</dd>
            <dt className="text-tertiary">{t`Automatic model invocation`}</dt>
            <dd className="text-default">
              {skill.disableModelInvocation ? t`Manual /skill invocation only` : t`Allowed`}
            </dd>
            <dt className="text-tertiary">{t`File location`}</dt>
            <dd className="break-all font-mono text-xs leading-5 text-default">{skill.filePath}</dd>
          </dl>
          <div className="mt-5 flex justify-end">
            <DialogClose asChild>
              <Button>{t`Close`}</Button>
            </DialogClose>
          </div>
        </div>
        <DialogCloseButton />
      </DialogContent>
    </Dialog>
  );
}
