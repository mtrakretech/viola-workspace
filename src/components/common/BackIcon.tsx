import type { SVGProps } from 'react';

/** The workspace back chevron: a thin, round-capped "<" that inherits the button's text colour. */
export function BackIcon({ size = 20, strokeWidth = 1.75, ...props }: Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> & { size?: number | string; strokeWidth?: number | string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="viola-back-icon" {...props}><path d="M14.5 5.5 8 12l6.5 6.5" /></svg>;
}
