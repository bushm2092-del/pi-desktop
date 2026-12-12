import type { SVGProps } from "react";

export function PiLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 560" {...props}>
      <path fill="#e58a7a" d="M420 280H280V140H0V0H420V280Z" />
      <path fill="#eab65d" d="M560 560H420V280H560V560Z" />
      <path fill="#4f8db4" d="M140 560H0V140H140V280H280V420H140V560Z" />
    </svg>
  );
}
