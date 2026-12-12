import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "../../lib/utils";

type MarqueeTextProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  children: ReactNode;
  scrollOnHover?: boolean;
  "data-thread-title"?: string;
};

/** 单行文本溢出时渐隐，悬停所在 group 时滚动至末尾。 */
function MarqueeText({ children, className, scrollOnHover = true, ...props }: MarqueeTextProps) {
  const viewportRef = useRef<HTMLSpanElement>(null);
  const contentRef = useRef<HTMLSpanElement>(null);
  const [distance, setDistance] = useState(0);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    const measure = () => {
      const overflow = content.getBoundingClientRect().width - viewport.getBoundingClientRect().width;
      setDistance(overflow > 0.5 ? overflow : 0);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const animationStyle = {
    "--marquee-distance": distance + "px",
    "--marquee-duration": Math.max(0.24, distance / 28) + "s",
  } as CSSProperties;

  return (
    <span
      {...props}
      ref={viewportRef}
      className={cn("marquee-text select-none", className)}
      data-marquee-text="true"
      data-marquee-scroll-on-hover={scrollOnHover ? "" : undefined}
      data-marquee-overflowing={distance > 0 ? "true" : undefined}
    >
      <span className="marquee-text-clip" style={scrollOnHover && distance > 0 ? animationStyle : undefined}>
        <span className="marquee-text-track">
          <span ref={contentRef} className="marquee-text-content">
            {children}
          </span>
        </span>
      </span>
    </span>
  );
}

export { MarqueeText };
