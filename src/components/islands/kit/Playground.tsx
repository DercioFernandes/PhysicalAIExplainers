/**
 * <Playground>: the layout inside an island.
 *
 *   <Playground
 *     explain={<>The arrow is <b>5</b> steps long.</>}
 *     readouts={<Readout ... />}
 *     controls={<><Slider ... /><Toggle ... /></>}
 *   >
 *     <Stage ...>...</Stage>
 *   </Playground>
 *
 * layout="stack" (default): stage, controls, readouts, explain line.
 * layout="side": on wide containers, readouts + controls sit in a column to the right.
 * Everything stacks on phones. It reacts to its own width (container queries), not the window.
 */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import './kit.css';

export interface PlaygroundProps {
  children: ReactNode;
  controls?: ReactNode;
  readouts?: ReactNode;
  /** One short, plain sentence that updates live. Wrap the numbers in <b>. */
  explain?: ReactNode;
  layout?: 'stack' | 'side';
  className?: string;
}

export function Playground({ children, controls, readouts, explain, layout = 'stack', className }: PlaygroundProps) {
  return (
    // Outer div = the size container; inner div = the grid that responds to it.
    <div className={`kit-pg${className ? ` ${className}` : ''}`} data-layout={layout}>
      <div className="kit-pg__inner">
        <div className="kit-pg__stage">{children}</div>
        {(readouts || controls) && (
          <div className="kit-pg__side">
            {controls && <div className="kit-pg__controls">{controls}</div>}
            {readouts && <div className="kit-pg__readouts">{readouts}</div>}
          </div>
        )}
        {explain && <Explain>{explain}</Explain>}
      </div>
    </div>
  );
}

/**
 * The live sentence. Sighted readers see every change instantly; screen readers get the
 * settled sentence ~0.7s after the reader stops moving (not 60 announcements a second).
 */
export function Explain({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [spoken, setSpoken] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setSpoken(ref.current?.textContent ?? ''), 700);
    return () => clearTimeout(t);
  });
  return (
    <>
      <p ref={ref} className="kit-explain" aria-hidden="true">
        {children}
      </p>
      <p className="visually-hidden" aria-live="polite">
        {spoken}
      </p>
    </>
  );
}
