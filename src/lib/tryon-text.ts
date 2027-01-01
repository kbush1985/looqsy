// Words in a look's try-on description that can change more than the hair. In Experiment 007 a description
// ending "the neck and shoulders are bare" made the model remove the person's shirt, so text like that is
// refused when it is saved, when a look is approved, and again just before a try-on is sent.
// Length words ("past the chest", "above the shoulders") and a bare neck, ears or forehead are fine: all tested.

const BODY = '(?:shoulders?|collar ?bones?|d[eé]collet(?:age|é)|cleavage|chest|breasts?|bust|torso|upper body|body|arms?|waist|stomach|midriff|back)';
const PART = `(?:${BODY}|neck|nape|throat|ears?|face|forehead|cheeks?)`;
const BARE = '(?:bare|bared|naked|nude|exposed|uncovered|unclothed|undressed|revealed|visible|showing)';
const LINK = '(?:is|are|stays?|left|kept|remains?|looks?|all|both|completely|fully|totally|entirely|clearly)';
const AND = '(?:\\s*,\\s*(?:and\\s+|or\\s+)?|\\s+(?:and|or|&)\\s+)(?:the\\s+|her\\s+|his\\s+|their\\s+)?';

// Text that asks for uncovered skin.
const UNCOVERED = [
  // "bare shoulders", "a bare neck and shoulders", "exposing her chest"
  new RegExp(`\\b(?:${BARE}|exposing|revealing|baring|showing off)\\s+(?:the\\s+|her\\s+|his\\s+|their\\s+|both\\s+)?(?:${PART}${AND})*${BODY}\\b`, 'i'),
  // "shoulders are bare", "the shoulders and neck completely bare"
  new RegExp(`\\b${BODY}(?:${AND}${PART})*\\s+(?:${LINK}\\s+)*${BARE}\\b`, 'i'),
  /\b(?:naked|nude|nudity|topless|shirtless|undressed|unclothed|braless|strapless|sleeveless|off[- ](?:the[- ])?shoulders?)\b/i,
];
// Any mention of clothes. Even "keep her shirt" is refused: every try-on already tells the model to leave clothes alone.
const CLOTHES = [
  /\b(?:clothes|clothing|clothed|outfits?|garments?|shirts?|t-shirts?|blouses?|dress|dresses|gowns?|sweaters?|jackets?|necklines?|bras?|bikinis?|lingerie|swimsuits?|underwear)\b/i,
];

const find = (rules: RegExp[], texts: (string | null | undefined)[]) => {
  for (const t of texts) {
    for (const rule of rules) {
      const hit = t?.replace(/\s+/g, ' ').match(rule);
      if (hit) return hit[0];
    }
  }
  return null;
};

// The first words that could change the client's body or clothes, or null. For saving and approving.
export const unsafeTryonWords = (...texts: (string | null | undefined)[]) => find([...UNCOVERED, ...CLOTHES], texts);

// Only text asking for uncovered skin. The last check before a try-on is sent, so a look approved before this
// rule existed can't undress a client, while a harmless "keep her clothing" doesn't take a live look down.
export const asksForBareSkin = (...texts: (string | null | undefined)[]) => find(UNCOVERED, texts) !== null;
