// Checks which look descriptions are refused. Run: npx tsx scripts/check-tryon-text.mts [file with one description per line]
import { readFileSync } from 'node:fs';
import { asksForBareSkin, unsafeTryonWords } from '../src/lib/tryon-text.ts';

const refuse = [
  'All of the hair is in the two puffs. The neck and shoulders are bare, natural black.', // removed a shirt, Experiment 007
  'The neck, ears and shoulders are completely bare.', 'A bun with bare shoulders.', 'A bare neck and shoulders.',
  'The shoulders and neck are\nbare.', 'Shoulders bare.', 'hair up, exposing her chest', 'Her collarbones are visible.',
  'an off-the-shoulder look', 'She wears a white dress.', 'No clothing is visible.', 'strapless', 'BARE SHOULDERS',
];
const allow = [
  'Long waves to the chest, center part.', 'ending above the shoulders, with a bare neck', 'The ears and neck are uncovered and no hair hangs below the ears.',
  'swept back with the neck bare, past the shoulders', 'sides faded down to bare skin above the ears', 'The whole forehead is showing, with no bangs.',
  'hair at the back is stacked, ears visible', 'swept back and off the face', 'none of the woman\'s own dark hair is visible', 'dressed in loose curls on top', '',
];
let bad = 0;
const expect = (t: string, want: boolean) => { const hit = unsafeTryonWords(t); if (!!hit !== want) { bad++; console.log(want ? 'MISSED' : `WRONGLY REFUSED (${hit})`, '-', t); } };
refuse.forEach((t) => expect(t, true));
allow.forEach((t) => expect(t, false));
if (process.argv[2]) readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean).forEach((t) => { const hit = unsafeTryonWords(t); if (hit) console.log(`refused (${hit}) - ${t}`); });
// Just before a try-on is sent, only bare skin stops it.
if (!asksForBareSkin(refuse[0]) || asksForBareSkin('Keep her own clothing.')) { bad++; console.log('WRONG at send time'); }
console.log(bad ? `${bad} wrong` : `ok: ${refuse.length} refused, ${allow.length} allowed`);
process.exit(bad ? 1 : 0);
