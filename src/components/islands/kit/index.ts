/**
 * Widget kit for interactive explainers. Import what you need:
 *
 *   import { Playground, Stage, Handle, Vector, Slider, Readout, colors, useSpring2D, springs } from '../kit';
 *   import Equation from '../kit/Equation';   // separate on purpose: KaTeX is heavy
 *
 * See ./README.md for principles, the API and a copyable example.
 */
export { Stage, useStage, niceStep } from './Stage';
export type { StageApi, StageProps } from './Stage';
export { Handle } from './Handle';
export type { HandleProps } from './Handle';
export { Point, Segment, Line, Vector, FunctionPlot, Area, Label } from './shapes';
export type { PointProps, SegmentProps, LineProps, VectorProps, FunctionPlotProps, AreaProps, LabelProps } from './shapes';
export { Slider, Toggle, Segmented, Button, Readout } from './controls';
export type { SliderProps, ToggleProps, SegmentedProps, SegmentedOption, ButtonProps, ReadoutProps } from './controls';
export { Playground, Explain } from './Playground';
export type { PlaygroundProps } from './Playground';
export { colors } from './colors';
export {
  useSpring,
  useSpring2D,
  useSpringArray,
  useMorph,
  useReducedMotion,
  animateSpring,
  springs,
  clamp,
  lerp,
  fmt,
} from './motion';
export type { SpringOptions, Vec2 } from './motion';
