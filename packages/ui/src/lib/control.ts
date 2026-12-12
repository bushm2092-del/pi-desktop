/** 所有控件共用的尺寸刻度，高度见主题里的 `--control-height-*`。 */
export type ControlSize = "2xs" | "xs" | "sm" | "md" | "lg" | "xl";

/** 所有控件共用的圆角刻度，取值见主题里的 `--control-radius-*`；不传则用 `--control-radius-default`。 */
export type ControlRadius = "sm" | "md" | "lg" | "xl" | "full";

export const controlRadiusClassNames: Record<ControlRadius, string> = {
  sm: "rounded-(--control-radius-sm)",
  md: "rounded-(--control-radius-md)",
  lg: "rounded-(--control-radius-lg)",
  xl: "rounded-(--control-radius-xl)",
  full: "rounded-(--control-radius-full)",
};

/** 未指定圆角时的默认类名。 */
export const defaultControlRadiusClassName = "rounded-(--control-radius-default)";

export function controlRadiusClassName(radius?: ControlRadius) {
  return radius ? controlRadiusClassNames[radius] : defaultControlRadiusClassName;
}
