const vowels: Record<string,string> = {'अ':'a','आ':'a','इ':'i','ई':'i','उ':'u','ऊ':'u','ए':'e','ऐ':'ai','ओ':'o','औ':'au','ा':'a','ि':'i','ी':'i','ु':'u','ू':'u','े':'e','ै':'ai','ो':'o','ौ':'au','ं':'n','ँ':'n','ः':'h'};
const consonants: Record<string,string> = {'क':'k','ख':'kh','ग':'g','घ':'gh','च':'ch','छ':'ch','ज':'j','झ':'jh','ट':'t','ठ':'th','ड':'d','ढ':'dh','ण':'n','त':'t','थ':'th','द':'d','ध':'dh','न':'n','प':'p','फ':'f','ब':'b','भ':'bh','म':'m','य':'y','र':'r','ल':'l','व':'v','श':'sh','ष':'sh','स':'s','ह':'h','ळ':'l'};
export function normalizeName(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}]+/gu, ' ').trim().split(/\s+/)
    .filter(part => !['श्री','श्रीमती','सुश्री','mr','mrs','ms','shri','smt','kumariji','जी'].includes(part))
    .map(part => {
      const letters = Array.from(part.replaceAll('़', ''));
      return letters.map((letter, i) => {
        const next = letters[i + 1];
        if (consonants[letter]) return consonants[letter] + (next && !vowels[next] && next !== '्' ? 'a' : '');
        return vowels[letter] ?? (letter === '्' ? '' : letter);
      }).join('').replace(/aa+/g, 'a').replace(/ee+/g, 'i').replace(/oo+/g, 'u').replace(/w/g, 'v');
    }).join(' ');
}
function distance(left: string, right: string) {
  let row = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (const [i, char] of Array.from(left).entries()) {
    const next = [i + 1];
    for (const [j, other] of Array.from(right).entries()) next.push(Math.min(row[j] + Number(char !== other), row[j + 1] + 1, next[j] + 1));
    row = next;
  }
  return row[right.length];
}
export function similarName(left: string, right: string) {
  const a = normalizeName(left);
  const b = normalizeName(right);
  if (a === b) return true;
  const longest = Math.max(a.length, b.length);
  return longest >= 5 && distance(a, b) / longest <= 0.24;
}
export function normalizeDate(value: string) {
  const raw = value.trim().replace(/[०-९]/g, digit => String(digit.charCodeAt(0) - 0x966));
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : raw.replace(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/, '$3-$2-$1');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const parsed = new Date(iso);
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === iso ? iso : null;
}
type DocumentFields = { type: string; fields: { name: string | null; dob: string | null } };
export function mismatches(documents: DocumentFields[]) {
  return documents.flatMap((left, index) => documents.slice(index + 1).flatMap(right => {
    return (['name', 'dob'] as const).flatMap(field => {
      const a = left.fields[field];
      const b = right.fields[field];
      if (!a || !b) return [];
      const aDate = normalizeDate(a);
      const same = field === 'name' ? similarName(a, b) : aDate !== null && aDate === normalizeDate(b);
      return same ? [] : [{ field, leftType: left.type, rightType: right.type, left: a, right: b }];
    });
  }));
}
