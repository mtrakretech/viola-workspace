import React, { useEffect, useRef, useState } from 'react';

/** A single continuous trail follows the actual portrait edges at every size. */
export function ApprovalTrail() {
  const svg = useRef<SVGSVGElement>(null);
  const [geometry, setGeometry] = useState<{ width: number; height: number; path: string } | null>(null);

  useEffect(() => {
    const container = svg.current?.parentElement;
    if (!container) return;
    const avatars = container.querySelectorAll<HTMLElement>('.approval-transfer-avatar');
    if (avatars.length !== 2) return;
    const measure = () => {
      const bounds = container.getBoundingClientRect();
      const a = avatars[0].getBoundingClientRect(), b = avatars[1].getBoundingClientRect();
      const ax = a.left - bounds.left + a.width / 2, ay = a.top - bounds.top + a.height / 2;
      const bx = b.left - bounds.left + b.width / 2, by = b.top - bounds.top + b.height / 2;
      const ar = a.width / 2, br = b.width / 2;
      const path = `M ${ax + ar} ${ay} A ${ar} ${ar} 0 1 0 ${ax - ar} ${ay} A ${ar} ${ar} 0 1 0 ${ax + ar} ${ay} L ${bx - br} ${by} A ${br} ${br} 0 1 1 ${bx + br} ${by} A ${br} ${br} 0 1 1 ${bx - br} ${by}`;
      setGeometry({ width: bounds.width, height: bounds.height, path });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container); avatars.forEach(avatar => observer.observe(avatar));
    return () => observer.disconnect();
  }, []);

  return <svg ref={svg} className="approval-continuous-trail" aria-hidden="true" viewBox={geometry ? `0 0 ${geometry.width} ${geometry.height}` : undefined}>
    {geometry && <>
      <path d={geometry.path} pathLength="1000" className="approval-continuous-trail-path" />
      <path d={geometry.path} pathLength="1000" className="approval-continuous-trail-path approval-continuous-trail-path-delayed" />
    </>}
  </svg>;
}
