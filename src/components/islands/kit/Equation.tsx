/**
 * <Equation tex="..." />: a small KaTeX formula inside an island.
 *
 * Lives in its own file (not in the kit's index) on purpose: KaTeX is ~260 KB of JS, and only the
 * islands that import Equation should pay for it.
 *
 *   import Equation from '../kit/Equation';
 *   <Equation tex={String.raw`\int_a^b f(x)\,dx`} />
 *
 * Assumes KaTeX's CSS is on the page (topic pages load it for the prose maths).
 */
import katex from 'katex';
import { useMemo } from 'react';
import './kit.css';

export interface EquationProps {
  tex: string;
  /** Centred block instead of inline. */
  display?: boolean;
  /** Colour of the formula. Default: inherit. */
  color?: string;
  className?: string;
}

export default function Equation({ tex, display = false, color, className }: EquationProps) {
  const html = useMemo(() => katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: false, output: 'htmlAndMathml' }), [tex, display]);
  return (
    <span
      className={`kit-eq${display ? ' kit-eq--display' : ''}${className ? ` ${className}` : ''}`}
      style={color ? { color } : undefined}
      // KaTeX output from our own TeX strings (never user input).
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export { Equation };
