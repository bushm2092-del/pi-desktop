import { useLingui } from "@lingui/react/macro";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import type { EditorView } from "@codemirror/view";
import { defaultWorkspacePreferences } from "@pi-desktop/protocol";
import { ComposerInput, isComposerSendKey } from "../composer/input/composer-input";
import { composerClipboardText, savedComposerDocument } from "../composer/input/composer-document";
import { usePreferences } from "../settings/preferences";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

interface UserMessageEditorProps {
  initialText: string;
  images: ReactNode;
  pending: boolean;
  disabled?: boolean;
  error?: string;
  onCancel: () => void;
  onSend: (text: string) => void;
}

export function UserMessageEditor({
  initialText, images, pending, disabled, error, onCancel, onSend,
}: UserMessageEditorProps) {
  const { t } = useLingui();
  const input = useRef<EditorView>(null);
  const [value, setValue] = useState(() => savedComposerDocument(initialText));
  const text = composerClipboardText(value);
  const sendWithEnter = usePreferences().data?.sendWithEnter ?? defaultWorkspacePreferences.sendWithEnter;
  useLayoutEffect(() => {
    const editor = input.current!;
    editor.dispatch({ selection: { anchor: editor.state.doc.length } });
    editor.focus();
  }, []);
  const canSend = !pending && !disabled && Boolean(text.trim());
  return (
    <form
      data-conversation-role="user"
      className="flex w-full min-w-0 flex-col gap-3 rounded-3xl bg-surface-secondary p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) onSend(text);
      }}
    >
      {images && <div className="flex flex-wrap gap-2 [&>img]:max-h-20 [&>img]:max-w-full [&>img]:rounded-lg">{images}</div>}
      <div className="-mx-3" inert={pending}>
        <ComposerInput
          input={input}
          value={value}
          placeholder={t`Message`}
          onChange={setValue}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !pending) {
              onCancel();
              return true;
            }
            if (!isComposerSendKey(event, sendWithEnter)) return false;
            if (canSend) onSend(text);
            return true;
          }}
        />
      </div>
      {error && <Alert variant="danger">{error}</Alert>}
      <div className="flex justify-end gap-1.5">
        <Button size="sm" variant="outline" className="bg-surface" disabled={pending} onClick={onCancel}>{t`Cancel`}</Button>
        <Button size="sm" variant="solid" color="primary" type="submit" disabled={!canSend}>{t`Send`}</Button>
      </div>
    </form>
  );
}
