/** Pakistani mobile numbers are stored as +923XXXXXXXXX. */
export function normalizePkPhone(input: string): string | null {
  const compact = input.trim().replace(/[\s()-]/g, "");
  if (!/^\+?\d+$/.test(compact)) return null;
  let digits = compact.startsWith("+") ? compact.slice(1) : compact;
  if (digits.startsWith("0092")) digits = digits.slice(4);
  if (digits.startsWith("92") && digits.length === 12 && digits[2] === "3") return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 11 && digits[1] === "3") return `+92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) return `+92${digits}`;
  return null;
}

export function phoneLookupValues(input: string): string[] {
  const values = new Set<string>([input.trim()]);
  const normalized = normalizePkPhone(input);
  if (normalized) {
    values.add(normalized);
    values.add(`0${normalized.slice(3)}`);
    values.add(normalized.slice(1));
  }
  return [...values];
}

export function samePersonName(left: string, right: string) {
  return left.trim().toLowerCase().replace(/\s+/g, " ") === right.trim().toLowerCase().replace(/\s+/g, " ");
}
