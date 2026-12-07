import { enterRoom, newRun, type DoorOffer } from '../src/systems/progression';
import { generateOffers } from '../src/systems/rooms';
import { Rng } from '../src/systems/rng';

const RUNS = 5000;
const errors: string[] = [];
const fail = (seed: number, msg: string) => {
  if (errors.length < 15) errors.push(`seed ${seed}: ${msg}`);
};
const stats: Record<string, number> = {};
const count = (k: string) => (stats[k] = (stats[k] ?? 0) + 1);

for (let seed = 1; seed <= RUNS; seed++) {
  const run = newRun(seed);
  const pick = new Rng(seed * 7919);
  let prevSnapshot = '';

  while (run.roomNo <= 10) {
    const offers = generateOffers(run);
    const target = run.roomNo + 1;

    // determinism
    const again = JSON.stringify(generateOffers(run));
    if (again !== JSON.stringify(offers)) fail(seed, `room ${run.roomNo}: offers not deterministic`);

    if (run.roomNo === 10) {
      if (offers.length !== 1 || offers[0].type !== 'boss') fail(seed, 'room 10 must offer one boss door');
      break;
    }
    if (offers.length !== 2) {
      fail(seed, `room ${run.roomNo}: expected 2 doors, got ${offers.length}`);
      break;
    }
    const [a, b] = offers;

    if (run.roomNo > 1) {
      if (a.type === b.type && target !== 5) fail(seed, `room ${run.roomNo}: both doors are ${a.type}`);
      if (a.color === b.color && a.color !== 'neutral') fail(seed, `room ${run.roomNo}: same color ${a.color}`);
      if (target <= 3 && [a, b].some((o) => o.type === 'combat' && o.risk !== 1)) fail(seed, `room ${run.roomNo}: early combat risk != 1`);
      if (run.hp / run.maxHp < 0.4 && !offers.some((o) => o.type === 'heal')) fail(seed, `room ${run.roomNo}: low hp but no heal door`);
      if (run.current.type === 'elite' && !offers.some((o) => o.type === 'heal')) fail(seed, `room ${run.roomNo}: no heal after elite`);
      if (target === 5) {
        const lowHp = run.hp / run.maxHp < 0.4;
        const ok = lowHp ? offers.some((o) => o.type === 'heal') && offers.some((o) => o.type === 'elite') : offers.every((o) => o.type === 'elite');
        if (!ok) fail(seed, 'room 5 must be two elites (or heal + elite when hp is low)');
      }
      if (target === 10 && !(offers.some((o) => o.type === 'heal') && offers.some((o) => o.type === 'weapon' || o.type === 'event'))) fail(seed, 'room 10 must be heal + weapon/event');
      if (target !== 5 && target < 7 && offers.some((o) => o.type === 'elite')) fail(seed, `elite offered too early (room ${target})`);
    }

    const choice: DoorOffer = pick.pick(offers);
    enterRoom(run, choice);
    // stand-in for combat damage so the heal rules get exercised
    run.hp = Math.max(1, run.hp - pick.int(0, run.current.type === 'elite' ? 40 : 22));
    count(run.current.type);

    const tail = run.history.slice(-3);
    if (tail.length === 3 && tail.every((t) => t === 'combat')) fail(seed, `3 combat rooms in a row at room ${run.roomNo}`);
    if (run.elites > 2) fail(seed, `more than 2 elites (${run.elites})`);
    prevSnapshot = JSON.stringify(run.history);
  }
  void prevSnapshot;
}

console.log(`Simulated ${RUNS} runs. Room type frequency:`, stats);
if (errors.length) {
  console.error(`\nFAILED (${errors.length}+ problems):\n- ` + errors.join('\n- '));
  process.exit(1);
}
console.log('All door rules hold.');
