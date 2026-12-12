import type { SVGProps } from "react";
import { iconClass } from "../../lib/icon-class";

interface IconPath {
  d: string;
  evenodd: boolean;
}

export function createIcon(size: string, viewBox: string, paths: IconPath[]) {
  return function Icon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg
        aria-hidden="true"
        className={iconClass}
        focusable="false"
        height={size}
        viewBox={viewBox}
        width={size}
        xmlns="http://www.w3.org/2000/svg"
        {...props}
      >
        {paths.map((path) => (
          <path
            key={path.d}
            d={path.d}
            fill="currentColor"
            {...(path.evenodd && { fillRule: "evenodd", clipRule: "evenodd" })}
          />
        ))}
      </svg>
    );
  };
}
