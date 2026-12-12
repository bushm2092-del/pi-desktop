import { useLingui } from "@lingui/react/macro";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import {
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@pi-desktop/ui/components/dialog";
import { cn } from "@pi-desktop/ui/lib/utils";
import type { ComponentProps, FormEventHandler, ReactNode } from "react";

export const threadFormControlClass =
  "bg-(--color-background-primary-soft) focus-visible:border-(--color-token-border-heavy)";

export function ThreadFormDialog({
  title,
  description,
  hideDescription,
  children,
  error,
  submitLabel,
  submitDisabled,
  closeDisabled,
  onSubmit,
  onCloseAutoFocus,
}: Pick<ComponentProps<typeof DialogContent>, "onCloseAutoFocus"> & {
  title: string;
  description: string;
  hideDescription?: boolean;
  children: ReactNode;
  error?: string;
  submitLabel: string;
  submitDisabled: boolean;
  closeDisabled?: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  const { t } = useLingui();

  return (
    <DialogContent
      className="max-h-[calc(100dvh-2rem)] w-[min(440px,calc(100dvw-2rem))] overflow-y-auto bg-(--color-surface-elevated-secondary) shadow-lg ring-[0.5px] ring-(--color-border)"
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <form className="flex flex-col gap-4 p-5" onSubmit={onSubmit}>
        <header className="flex flex-col gap-1.5 pe-8">
          <DialogTitle className="text-[length:var(--text-heading-md)] leading-7 font-semibold text-emphasis">
            {title}
          </DialogTitle>
          <DialogDescription className={cn("text-sm text-secondary", hideDescription && "sr-only")}>
            {description}
          </DialogDescription>
        </header>
        {children}
        {error ? (
          <Alert variant="danger">
            {error}
          </Alert>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <DialogClose asChild>
            <Button disabled={closeDisabled}>{t`Cancel`}</Button>
          </DialogClose>
          <Button type="submit" variant="solid" color="primary" disabled={submitDisabled}>
            {submitLabel}
          </Button>
        </div>
      </form>
      <DialogCloseButton disabled={closeDisabled} />
    </DialogContent>
  );
}
