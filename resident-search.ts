export type SearchResident = { id: string; fullName: string; relationship?: string | null; birthDate?: string | Date | null; fatherId?: string | null; motherId?: string | null };
export type SearchHousehold = { id: string; headName: string; householdNo?: string | null; area?: string | null; address?: string | null; phone?: string | null; members: SearchResident[] };
export function normalizeSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d").replace(/\s+/g, " ").trim();
}
function formatVnDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()} ${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}
export function searchHouseholds<T extends SearchHousehold>(households: T[], query: string): T[] {
  const terms = normalizeSearch(query).split(/[,;–—]+|\s+-\s+/).map(t => t.trim()).filter(Boolean);
  if (!terms.length) return [];
  const people = new Map(households.flatMap(h => h.members.map(m => [m.id, m] as const)));
  const parsed = terms.map(t => { const r = /^(bo|cha|me|chu ho|ten)\s+(.+)$/.exec(t); return { kind: r?.[1] ?? "any", name: r?.[2] ?? t }; });
  const match = (value: string | null | undefined, name: string) => !!value && normalizeSearch(value).includes(name);
  return households.filter(h => {
    if (!parsed.filter(t => t.kind === "chu ho").every(t => match(h.headName, t.name))) return false;
    const personTerms = parsed.filter(t => t.kind !== "chu ho");
    if (!personTerms.length) return true;
    if (!personTerms.some(t => ["bo","cha","me","ten"].includes(t.kind))) {
      return personTerms.every(t =>
        match(h.headName, t.name) ||
        match(h.householdNo, t.name) ||
        match(h.area, t.name) ||
        match(h.address, t.name) ||
        match(h.phone, t.name) ||
        h.members.some(m => match(m.fullName, t.name) || match(formatVnDate(m.birthDate), t.name))
      );
    }
    return h.members.some(m => personTerms.every(t => {
      if (t.kind === "bo" || t.kind === "cha") return match(m.fatherId ? people.get(m.fatherId)?.fullName : undefined,t.name);
      if (t.kind === "me") return match(m.motherId ? people.get(m.motherId)?.fullName : undefined,t.name);
      return match(m.fullName,t.name);
    }));
  });
}
// Parent searches require explicit verified parent IDs; household roles alone are insufficient.
