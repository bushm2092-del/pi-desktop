import type { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import { useEffect, useState } from "react";
import { bindingFromEvent, isValidBinding } from "./keys";
import type { ShortcutId } from "./registry";
import { findConflict, useShortcutStore } from "./store";

const invalidBinding = msg`Shortcuts must include ⌘ or Ctrl`;

/** 录制态：按下组合键保存，Esc 取消。 */
export function useShortcutRecorder(id: ShortcutId) {
  const { t, i18n } = useLingui();
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<MessageDescriptor | null>(null);

  useEffect(() => {
    if (!recording) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") {
        setRecording(false);
        setError(null);
        return;
      }
      const binding = bindingFromEvent(event);
      if (!binding) return;
      if (!isValidBinding(binding)) {
        setError(invalidBinding);
        return;
      }
      const { overrides, setBinding } = useShortcutStore.getState();
      const conflict = findConflict(overrides, id, binding);
      if (conflict) {
        setError(conflict.title);
        return;
      }
      setBinding(id, binding);
      setRecording(false);
      setError(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [recording, id]);

  return {
    recording,
    error: error && (error === invalidBinding ? i18n._(error) : t`Already used by “${i18n._(error)}”`),
    start: () => {
      setError(null);
      setRecording(true);
    },
    cancel: () => {
      setError(null);
      setRecording(false);
    },
  };
}
