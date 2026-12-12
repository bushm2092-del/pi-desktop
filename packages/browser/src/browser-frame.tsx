interface BrowserFrameProps {
  url: string;
  reloadKey: number;
  title: string;
  className: string;
  onLoad: () => void;
}

export function BrowserFrame({ url, reloadKey, title, className, onLoad }: BrowserFrameProps) {
  return (
    <iframe
      key={`${reloadKey}:${url}`}
      src={url}
      title={title}
      className={className}
      referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-forms allow-popups"
      onLoad={onLoad}
    />
  );
}
