/**
 * One idea: "how far" and "how fast" are two different numbers.
 * Press play (or scrub the time) and watch the cart drive while its distance-over-time graph draws itself.
 */
import { useState } from 'react';
import { Button, FunctionPlot, Label, Playground, Point, Readout, Segment, Slider, Stage, colors, fmt } from '../../kit';
import { Cart, PauseIcon, PlayIcon, TRIP, TrackMarks, dist, secs, speed, usePlayClock } from './shared';

export default function CartRide() {
  const [t, setT] = useState(3);
  const clock = usePlayClock(t, setT, TRIP);
  const d = dist(t);
  const v = speed(t);

  const mood = t <= 0 ? 'is waiting at the start' : t >= TRIP ? 'has stopped at the finish' : v < 0.5 ? 'is creeping along' : v > 1.3 ? 'is going fast' : 'is rolling';

  return (
    <Playground
      explain={
        <>
          After <b>{secs(t)} s</b> the cart {mood}. The odometer says it has driven <b>{fmt(d)} m</b> so far. The speedometer
          says that right now it is moving at <b>{fmt(v)} m/s</b>.
        </>
      }
      controls={
        <>
          <Button variant="primary" icon={clock.playing ? <PauseIcon /> : <PlayIcon />} onClick={clock.toggle}>
            {clock.playing ? 'Pause' : t >= TRIP ? 'Drive again' : 'Drive'}
          </Button>
          <Slider
            label="Time"
            value={t}
            onChange={(x) => {
              clock.stop();
              setT(x);
            }}
            min={0}
            max={TRIP}
            step={0.1}
            units="s"
          />
        </>
      }
      readouts={
        <>
          <Readout label="Odometer (how far)" value={d} units="m" color={colors.accent} big />
          <Readout label="Speedometer (how fast)" value={v} units="m/s" color={colors.teal} big />
        </>
      }
    >
      <Stage x={[-0.4, 8.6]} y={[-0.35, 1]} aspect={6.5} compactAspect={3.2} grid={false} axes={false} ticks={false} label="A robot cart on a straight track marked in metres">
        <Segment from={{ x: -0.4, y: 0.06 }} to={{ x: 8.6, y: 0.06 }} color={colors.ink3} width={2} />
        <Segment from={{ x: 0, y: 0.06 }} to={{ x: d, y: 0.06 }} color={colors.accent} width={5} />
        <TrackMarks upTo={8} />
        <Cart x={d} y={0.06} />
      </Stage>
      <div style={{ height: 10 }} />
      <Stage x={[-0.4, 8.6]} y={[-0.6, 8.8]} aspect={2.3} compactAspect={1.25} xStep={1} yStep={2} xLabel="time (s)" yLabel="distance (m)" label="Graph of the distance driven against time, drawn up to now">
        <FunctionPlot f={dist} domain={[0, TRIP]} color={colors.ink3} width={1.5} dashed="2 6" />
        {t > 0.02 && <FunctionPlot f={dist} domain={[0, t]} color={colors.accent} width={3.5} samples={160} />}
        <Segment from={{ x: t, y: 0 }} to={{ x: t, y: d }} color={colors.ink3} width={1.5} dashed />
        <Point at={{ x: t, y: d }} color={colors.accent} r={6.5} />
        <Label at={{ x: t, y: d }} offset={t < 2.5 ? [12, -16] : [-12, -18]} anchor={t < 2.5 ? 'start' : 'end'} mono color={colors.accent}>
          {fmt(d, 1)} m
        </Label>
      </Stage>
    </Playground>
  );
}
