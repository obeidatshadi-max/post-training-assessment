// Contact details typed by participants, stored in one form (shared by the quiz and the 30-day follow-up).

// Arabic-Indic (٠-٩) and Persian (۰-۹) digits → 0-9
function toLatinDigits(s) {
  return s
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0));
}

// Accept the ways people really type an Iraqi number and store one form: 07XXXXXXXXX.
function normalizeMobile(raw) {
  let m = toLatinDigits(raw).replace(/[^\d+]/g, '');
  m = m.replace(/^\+/, '');
  if (m.startsWith('00964')) m = m.slice(5);
  else if (m.startsWith('964')) m = m.slice(3);
  if (/^7\d{9}$/.test(m)) m = '0' + m;
  return m;
}

// Remove stray spaces (common when pasting) and lowercase.
function normalizeEmail(raw) {
  return toLatinDigits(raw).replace(/\s+/g, '').toLowerCase();
}

// Mobile or email, whichever was typed, in the stored form
function contactKey(raw) {
  const s = String(raw || '').trim();
  return s.includes('@') ? normalizeEmail(s) : normalizeMobile(s);
}

// Short one-way tag for "whose draft is this" on a shared phone (the draft never stores the contact itself)
function draftOwner(contact, firstName) {
  const s = String(contact || '') + '|' + String(firstName || '').trim().toLowerCase();
  let h = 0x811c9dc5;                                  // FNV-1a, 32 bit
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

if (typeof module !== 'undefined') module.exports = { toLatinDigits, normalizeMobile, normalizeEmail, contactKey, draftOwner };
