import "react";

declare module "react" {
  // 参考设计大量通过内联样式写入 CSS 自定义属性。
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}
