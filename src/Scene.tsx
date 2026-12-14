import type { CSSProperties } from 'react';

/** How many times wider than tall the drawing is. */
const shape = (svg: string) => { const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/)!; return +w / +h; };
/** The far left or right sliver of a drawing, stretched sideways. */
const edge = (svg: string, right: boolean) =>
  svg.replace(/viewBox="0 0 (\d+) (\d+)" preserveAspectRatio="[^"]*"/, (_, w, h) => `viewBox="${right ? +w - 1 : 0} 0 1 ${h}" preserveAspectRatio="none"`);

/** A drawing as wide as the window. Past its own width the edges carry on to the sides, so it never grows too tall or loses its top. */
export const Scene = ({ svg, className = '' }: { svg: string; className?: string }) => (
  <div className={`scene ${className}`} style={{ '--w': shape(svg) } as CSSProperties}>
    <div className="edge" dangerouslySetInnerHTML={{ __html: edge(svg, false) }} />
    <div className="art" dangerouslySetInnerHTML={{ __html: svg }} />
    <div className="edge" dangerouslySetInnerHTML={{ __html: edge(svg, true) }} />
  </div>
);
