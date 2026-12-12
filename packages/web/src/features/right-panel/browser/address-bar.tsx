import { useLingui } from "@lingui/react/macro";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { ExternalOpenIcon } from "../icons";
import { displayHost } from "./address";
import styles from "../viewer-controls.module.css";
import { cn } from "@pi-desktop/ui/lib/utils";

interface AddressBarProps {
  url: string | undefined;
  /** 提交地址；返回 `false` 表示输入不是有效网址。 */
  onSubmit: (address: string) => boolean;
  onOpenExternal: () => void;
}

/** 胶囊地址栏：失焦时居中显示域名，聚焦后显示完整地址并可编辑。 */
export function AddressBar({ url, onSubmit, onOpenExternal }: AddressBarProps) {
  const { t } = useLingui();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const editing = draft !== null;
  useLayoutEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const accepted = onSubmit(draft ?? "");
    setInvalid(!accepted);
    if (accepted) input.current?.blur();
  }

  return (
    <div className="address-sc8Y_7 flex min-w-0 flex-1 items-center justify-center px-1 no-drag">
      <form
        onSubmit={submit}
        className="relative w-full max-w-[770px] min-w-0"
        aria-label={t`Address bar`}
        data-invalid={invalid ? "" : undefined}
      >
        <div
          className={cn(
            styles.capsule,
            styles.controlSurface,
            styles.inputSurface,
            "group/address-bar flex w-full min-w-0 cursor-text items-center overflow-hidden rounded-full focus-within:ring-1 focus-within:ring-inset focus-within:ring-border data-[invalid]:ring-1 data-[invalid]:ring-(--color-text-danger)",
          )}
          data-invalid={invalid ? "" : undefined}
        >
          <span className="w-7 shrink-0" aria-hidden="true" />
          <input
            ref={input}
            className={`h-full w-full min-w-0 cursor-text bg-transparent py-0 text-sm leading-[18px] text-default outline-none select-text placeholder:text-tertiary placeholder:text-center [-webkit-mask-image:linear-gradient(to_right,black_calc(100%_-_16px),transparent)] ${editing ? "text-start" : "text-center"}`}
            dir="ltr"
            aria-label={t`Search or enter a URL`}
            aria-invalid={invalid}
            placeholder={t`Enter a URL`}
            spellCheck={false}
            value={editing ? draft : displayHost(url)}
            onFocus={() => setDraft(url ?? "")}
            onBlur={() => {
              setDraft(null);
              setInvalid(false);
            }}
            onChange={(event) => {
              setDraft(event.target.value);
              setInvalid(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") event.currentTarget.blur();
            }}
          />
          <IconButton
            type="button"
            radius="full"
            iconSize="sm"
            aria-label={t`Open in external browser`}
            disabled={!url}
            className="size-7 opacity-0 group-focus-within/address-bar:opacity-100 group-hover/address-bar:opacity-100 disabled:opacity-0"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onOpenExternal}
          >
            <ExternalOpenIcon />
          </IconButton>
        </div>
      </form>
    </div>
  );
}
