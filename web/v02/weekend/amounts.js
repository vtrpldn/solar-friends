// Shared quantity display for panels, screens and inspectors. Money has its own form in money.js.
// Up to one decimal unless asked for more, no trailing zeros, thousands grouped: "8", "129.5", "2,077".
export const amount = (n, digits = 1) =>
  (Number((Number(n) || 0).toFixed(digits)) || 0).toLocaleString('en-US', {maximumFractionDigits: digits});
// A count with its noun: "1 egg", "3 eggs".
export const counted = (n, one, many = one + 's') => `${amount(n)} ${Number(amount(n)) === 1 ? one : many}`;
// A level against its limit reads the same everywhere: "54.5 / 100 L".
export const outOf = (n, max, unit = '') => `${amount(n)} / ${amount(max)}${unit && ' ' + unit}`;
// Joins facts with a middle dot, without leaving one after a full sentence.
// The space before the dot does not break, so a wrapped line never starts with one.
export const facts = (...parts) => parts.map(p => String(p || '').trim()).filter(Boolean)
  .reduce((text, part) => text ? text + (/[.!?…]$/.test(text) ? ' ' : '\u00a0· ') + part : part, '');
