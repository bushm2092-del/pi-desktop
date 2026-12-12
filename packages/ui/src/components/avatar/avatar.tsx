import type { ComponentProps } from "react";
import { Avatar as AvatarPrimitive } from "radix-ui";
import { cn } from "../../lib/utils";

interface AvatarProps extends Omit<ComponentProps<typeof AvatarPrimitive.Root>, "children"> {
  src?: string;
  /** 无图片时显示的文字，通常是名字缩写。 */
  fallback: string;
}

/** 圆形头像，默认 20px，通过 `className` 调整尺寸。 */
function Avatar({ src, fallback, className, ...props }: AvatarProps) {
  return (
    <AvatarPrimitive.Root
      className={cn("flex size-5 shrink-0 overflow-hidden rounded-full", className)}
      {...props}
    >
      {src && <AvatarPrimitive.Image src={src} alt="" className="size-full object-cover" />}
      <AvatarPrimitive.Fallback className="flex size-full items-center justify-center bg-(--orange-600) text-[10px] font-semibold text-white">
        {fallback}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}

export { Avatar };
export type { AvatarProps };
