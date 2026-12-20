/**
 * One idea (Bayes' rule by counting): the detector beeps at 9 in 10 doors, but a beep does NOT
 * mean "9 in 10 door". Picture 100 stops, zoom in on the beeps, and count how many are doors.
 */
import { useState } from 'react';
import { Playground, Readout, Segmented, Slider, Stage, colors, fmt } from '../../kit';
import { CountGrid, LegendRow, TILE_A, TILE_B } from './CountGrid';
import type { Focus } from './CountGrid';

const HIT = 0.9; // the detector beeps at 9 in 10 doors

export default function DoorBeep() {
  const [doors, setDoors] = useState(30);
  const [falseAlarm, setFalseAlarm] = useState(0.2);
  const [focus, setFocus] = useState<Focus>('all');

  const walls = 100 - doors;
  const bd = Math.round(doors * HIT);
  const bw = Math.round(walls * falseAlarm);
  const beeps = bd + bw;
  const post = beeps ? bd / beeps : null;

  return (
    <Playground
      layout="side"
      explain={
        focus === 'all' ? (
          <>
            Of 100 stops in the hallway, <b>{doors}</b> are doors. The detector beeps at <b>{bd}</b> of the doors (9 in 10), but also at <b>{bw}</b> of the{' '}
            {walls} walls. Now pretend you heard a beep: zoom in on the beeps.
          </>
        ) : beeps === 0 ? (
          <>No beeps at all, so there is nothing to zoom in on.</>
        ) : (
          <>
            You heard a beep. There are <b>{beeps}</b> beeps in total and <b>{bd}</b> of them are doors: <b>{bd} in {beeps}</b>, about <b>{fmt(post!, 2)}</b>. Not 0.9!{' '}
            {bw > 0 ? 'The beeping walls water it down.' : 'With no false alarms, a beep always means door.'}
          </>
        )
      }
      controls={
        <>
          <Segmented<Focus>
            label="Look at"
            value={focus}
            onChange={setFocus}
            options={[
              { value: 'all', label: 'All stops' },
              { value: 'marked', label: 'Only beeps' },
            ]}
          />
          <Slider label="Doors (of 100 stops)" value={doors} onChange={setDoors} min={0} max={100} step={1} color={colors.teal} />
          <Slider label="False beeps at walls" value={falseAlarm} onChange={setFalseAlarm} min={0} max={0.5} step={0.05} format={(v) => `${Math.round(v * 100)} in 100`} />
        </>
      }
      readouts={
        <>
          <Readout label="Beep, if door" value={HIT} decimals={2} />
          <Readout label="Door, if beep" value={post} decimals={2} color={colors.accent} big fallback="no beeps" />
        </>
      }
    >
      <Stage x={[0, 16]} y={[0, 10]} aspect={1.6} compactAspect={1.3} grid={false} axes={false} ticks={false} label={`100 hallway stops: ${doors} doors, ${beeps} beeps, ${bd} of them at doors`}>
        <CountGrid counts={{ a: doors, aMarked: bd, bMarked: bw }} focus={focus} fillA={colors.teal} fillB={colors.ink3} opacityA={TILE_A} opacityB={TILE_B} />
        <LegendRow y={7.6} swatch={{ fill: colors.teal, opacity: TILE_A }} text="a door" />
        <LegendRow y={6.2} swatch={{ fill: colors.ink3, opacity: TILE_B }} text="a wall" />
        <LegendRow y={4.8} swatch={{ fill: colors.ink3, opacity: 0 }} text="it beeped" dot />
      </Stage>
    </Playground>
  );
}
