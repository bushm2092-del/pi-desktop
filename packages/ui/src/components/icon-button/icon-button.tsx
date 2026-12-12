import { Button, type ButtonProps } from "../button/button";

export interface IconButtonProps extends Omit<ButtonProps, "uniform" | "aria-label"> {
  /** 图标按钮必须提供可访问名称。 */
  "aria-label": string;
}

/**
 * 仅图标按钮。
 *
 * 复用 Button 的交互和尺寸，固定为正方形，并在类型层强制 aria-label。
 */
function IconButton(props: IconButtonProps) {
  return <Button uniform {...props} />;
}

export { IconButton };
