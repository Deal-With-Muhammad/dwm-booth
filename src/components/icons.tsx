/** Line icons, one weight, drawn on a 24 grid. */
const base = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const Close = () => <svg {...base} aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const Turn = () => <svg {...base} aria-hidden><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5" /></svg>;
export const Sound = ({ on }: { on: boolean }) => (
  <svg {...base} aria-hidden><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />{on ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}</svg>
);
export const Two = () => <svg {...base} aria-hidden><circle cx="8" cy="9" r="3" /><circle cx="17" cy="10" r="2.4" /><path d="M2.5 19c.6-3.4 2.8-5 5.5-5s4.900 1.600 5.500 5M15.500 14.800c2.700-.500 5.200.800 6 4.200" /></svg>;
export const Pictures = () => <svg {...base} aria-hidden><rect x="3.500" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.500" /><path d="M4 17l5-4 3.500 2.500L16 12l4.500 4" /></svg>;
export const Flip = () => <svg {...base} aria-hidden><path d="M12 4v16M9 7L3.500 17H9zM15 7l5.500 10H15z" /></svg>;
