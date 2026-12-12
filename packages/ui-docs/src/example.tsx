import type { ReactNode } from "react";
import styles from "./gallery.module.css";

export function Example({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className={"rp-not-doc " + styles.example}>
      <div className={styles.exampleBody}>{children}</div>
      {title && <h3 className={styles.exampleTitle}>{title}</h3>}
    </div>
  );
}
