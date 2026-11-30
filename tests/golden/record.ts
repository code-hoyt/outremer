// Re-record the golden logs from the CURRENT rules. Only do this for an intended rules change, and say so in
// docs/DECISIONS.md / the changelog: the logs are the parity contract (see golden.ts).
//   GOLDEN_UPDATE=1 npm run golden:record
import { writeFileSync } from 'node:fs';
import { record, replay, SCENARIOS } from './golden';

if (!process.env.GOLDEN_UPDATE) { console.error('Refusing to overwrite the golden logs without GOLDEN_UPDATE=1.'); process.exit(1); }
for (const sc of SCENARIOS) {
  const log = record(sc);
  const err = replay(JSON.parse(JSON.stringify(log)));
  console.log(sc.name, log.outcome, 'turns', log.turns.length, err ? 'REPLAY FAIL ' + err.slice(0, 300) : 'replay ok');
  writeFileSync(new URL(`./logs/${sc.name}.json`, import.meta.url), JSON.stringify(log));
}
