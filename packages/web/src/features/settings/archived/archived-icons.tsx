import type { SVGProps } from "react";

const common = {
  "aria-hidden": true,
  focusable: false,
  width: 16,
  height: 16,
  viewBox: "0 0 16 16",
  xmlns: "http://www.w3.org/2000/svg",
} as const;

export function FilterLinesIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...common} {...props}>
      <path
        d="M10 11.4746C10.2899 11.4746 10.5254 11.7101 10.5254 12C10.5254 12.2899 10.2899 12.5254 10 12.5254H6C5.71005 12.5254 5.47461 12.2899 5.47461 12C5.47461 11.7101 5.71005 11.4746 6 11.4746H10Z M12 7.47461C12.2899 7.47461 12.5254 7.71005 12.5254 8C12.5254 8.28995 12.2899 8.52539 12 8.52539H4C3.71005 8.52539 3.47461 8.28995 3.47461 8C3.47461 7.71005 3.71005 7.47461 4 7.47461H12Z M14 3.47461C14.2899 3.47461 14.5254 3.71005 14.5254 4C14.5254 4.28995 14.2899 4.52539 14 4.52539H2C1.71005 4.52539 1.47461 4.28995 1.47461 4C1.47461 3.71005 1.71005 3.47461 2 3.47461H14Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function ChevronDownIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...common} width={20} height={21} viewBox="0 0 20 21" fill="none" {...props}>
      <path
        d="M15.2793 7.71101C15.539 7.45131 15.961 7.45131 16.2207 7.71101C16.4804 7.97071 16.4804 8.39272 16.2207 8.65242L10.4707 14.4024C10.211 14.6621 9.78902 14.6621 9.52932 14.4024L3.77932 8.65242L3.69436 8.54792C3.52385 8.28979 3.55205 7.93828 3.77932 7.71101C4.00659 7.48374 4.3581 7.45554 4.61623 7.62605L4.72073 7.71101L10 12.9903L15.2793 7.71101Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="0.6"
      />
    </svg>
  );
}
