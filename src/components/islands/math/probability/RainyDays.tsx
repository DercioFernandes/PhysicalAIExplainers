/**
 * One idea: "given that..." means zooming in. The chance of rain on any day is one number;
 * the chance of rain on a CLOUDY day is a different number: look only at the cloudy days and count again.
 */
import { useState } from 'react';
import { Playground, Readout, Segmented, Slider, Stage, colors, fmt } from '../../kit';
import { CountGrid, LegendRow, TILE_A, TILE_B } from './CountGrid';
import type { Focus } from './CountGrid';

const SUNNY_RAIN = 0.1; // it rains on 1 in 10 sunny-morning days

export default function RainyDays() {
  const [cloudy, setCloudy] = useState(30);
  const [rainIfCloudy, setRainIfCloudy] = useState(0.8);
  const [focus, setFocus] = useState<Focus>('all');

  const sunny = 100 - cloudy;
  const rc = Math.round(cloudy * rainIfCloudy);
  const rs = Math.round(sunny * SUNNY_RAIN);
  const rain = rc + rs;
  const pAll = rain / 100;
  const pCloudy = cloudy ? rc / cloudy : null;
  const pSunny = sunny ? rs / sunny : null;

  const compare = (p: number) => (p > pAll + 0.03 ? 'more likely' : p < pAll - 0.03 ? 'less likely' : 'about as likely');

  let explain;
  if (focus === 'all') {
    explain = (
      <>
        Out of all <b>100</b> days, it rained on <b>{rain}</b>. So on a random day the chance of rain is <b>{rain} in 100</b>. Now zoom in on the cloudy days.
      </>
    );
  } else if (focus === 'a') {
    explain =
      cloudy === 0 ? (
        <>There are no cloudy days to look at.</>
      ) : (
        <>
          Looking <b>only at the {cloudy} cloudy days</b>, it rained on <b>{rc}</b> of them: <b>{rc} in {cloudy}</b>, about <b>{fmt(pCloudy!, 2)}</b>. Knowing the morning was cloudy makes rain{' '}
          {compare(pCloudy!)} than {rain} in 100.
        </>
      );
  } else {
    explain =
      sunny === 0 ? (
        <>There are no sunny days to look at.</>
      ) : (
        <>
          Looking <b>only at the {sunny} sunny days</b>, it rained on <b>{rs}</b> of them: <b>{rs} in {sunny}</b>, about <b>{fmt(pSunny!, 2)}</b>. A sunny morning makes rain {compare(pSunny!)}.
        </>
      );
  }

  return (
    <Playground
      layout="side"
      explain={explain}
      controls={
        <>
          <Segmented<Focus>
            label="Look at"
            value={focus}
            onChange={setFocus}
            options={[
              { value: 'all', label: 'All days' },
              { value: 'a', label: 'Cloudy' },
              { value: 'b', label: 'Sunny' },
            ]}
          />
          <Slider label="Cloudy mornings (of 100)" value={cloudy} onChange={setCloudy} min={0} max={100} step={1} color={colors.teal} />
          <Slider label="Rain on a cloudy day" value={rainIfCloudy} onChange={setRainIfCloudy} min={0} max={1} step={0.1} format={(v) => `${Math.round(v * 10)} in 10`} />
        </>
      }
      readouts={
        <>
          <Readout label="Rain, any day" value={pAll} color={colors.accent} />
          <Readout label="Rain, if cloudy" value={pCloudy} color={colors.accent} fallback="no cloudy days" />
        </>
      }
    >
      <Stage x={[0, 16]} y={[0, 10]} aspect={1.6} compactAspect={1.3} grid={false} axes={false} ticks={false} label={`100 days: ${cloudy} cloudy, ${rain} with rain`}>
        <CountGrid counts={{ a: cloudy, aMarked: rc, bMarked: rs }} focus={focus} fillA={colors.teal} fillB={colors.ink3} opacityA={TILE_A} opacityB={TILE_B} />
        <LegendRow y={7.6} swatch={{ fill: colors.teal, opacity: TILE_A }} text="cloudy morning" />
        <LegendRow y={6.2} swatch={{ fill: colors.ink3, opacity: TILE_B }} text="sunny morning" />
        <LegendRow y={4.8} swatch={{ fill: colors.ink3, opacity: 0 }} text="it rained" dot />
      </Stage>
    </Playground>
  );
}
