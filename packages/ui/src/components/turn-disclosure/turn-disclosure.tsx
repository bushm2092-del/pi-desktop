import { cn } from "../../lib/utils";
import { ChevronRightIcon } from "../icons/icons";

interface TurnDisclosureProps {
  /** 例如「用时 19m 17s」。 */
  children: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

/** 一轮回复顶部的折叠按钮，点击收起或展开这一轮的中间过程。 */
function TurnDisclosure({ children, open, onOpenChange, className }: TurnDisclosureProps) {
  return (
    <div className="text-[14px]/[21px] text-secondary">
      <button
        type="button"
        data-turn-disclosure-button=""
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className={cn(
          "no-drag cursor-interaction inline-flex max-w-full flex-wrap items-center gap-1 rounded-md border-0 bg-transparent p-0 whitespace-nowrap text-tertiary select-none hover:text-default focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0",
          className,
        )}
      >
        <span>{children}</span>
        <ChevronRightIcon
          className={cn(
            "size-3.5 shrink-0 transition-[rotate] duration-basic motion-reduce:transition-none",
            open ? "rotate-90" : "rotate-0",
          )}
        />
      </button>
    </div>
  );
}

export { TurnDisclosure };
export type { TurnDisclosureProps };
