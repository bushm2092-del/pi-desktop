import styles from "./provider-name.module.css";

export function ProviderName({ id, children }: { id: string; children: string }) {
  if (id !== "radius") return <>{children}</>;
  return (
    <span>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {Array.from(children, (letter, index) => (
          <span
            key={index}
            className={styles.letter}
            style={{ animationDelay: `${(index % 16) * 100 - 1600}ms` }}
          >
            {letter}
          </span>
        ))}
      </span>
    </span>
  );
}
