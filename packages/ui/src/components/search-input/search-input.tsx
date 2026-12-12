import { useId } from "react";
import { cn } from "../../lib/utils";
import { SearchCompactIcon } from "../icons/icons";
import { Input, type InputProps } from "../input/input";

interface SearchInputProps extends Omit<InputProps, "type" | "startSlot" | "endSlot" | "containerClassName"> {
  /** 无障碍标签，视觉上隐藏。 */
  label: string;
}

/** 搜索输入框，左侧带搜索图标，默认胶囊外形。`className` 作用于外层容器。 */
function SearchInput({ label, className, id, size, radius, ...props }: SearchInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <>
      <label className="sr-only" htmlFor={inputId}>
        {label}
      </label>
      <Input
        id={inputId}
        role="searchbox"
        autoComplete="off"
        size={size}
        radius={radius}
        containerClassName={cn(
          "no-drag border-(--color-border-primary-outline) bg-transparent text-sm leading-5",
          className,
        )}
        startSlot={
          <span className="flex shrink-0 items-center justify-center text-tertiary" aria-hidden="true">
            <SearchCompactIcon />
          </span>
        }
        {...props}
        type="text"
      />
    </>
  );
}

export { SearchInput };
export type { SearchInputProps };
