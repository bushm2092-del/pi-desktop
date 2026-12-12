import { useLayoutEffect, useRef, useState } from "react";
import { Markdown } from "../markdown/markdown";
import styles from "./turn-navigator.module.css";

export function TurnResponsePreview({ response }: { response: string }) {
  const excerpt = useRef<HTMLDivElement>(null);
  const [truncated, setTruncated] = useState(false);

  useLayoutEffect(() => {
    const element = excerpt.current;
    if (!element) return;
    const measure = () => setTruncated(element.scrollHeight > element.clientHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    measure();
    return () => observer.disconnect();
  }, [response]);

  return (
    <div ref={excerpt} className={styles.responseExcerpt}>
      <Markdown variant="preview" className={styles.previewResponse}>{response}</Markdown>
      {truncated && <span className={styles.responseEllipsis} aria-hidden="true">…</span>}
    </div>
  );
}
