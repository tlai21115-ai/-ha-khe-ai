export type SearchResident = { id: string; fullName: string; relationship?: string | null; birthDate?: string | Date | null };
export type SearchHousehold = { id: string; headName: string; members: SearchResident[] };
export function normalizeSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d").replace(/\s+/g, " ").trim();
}
export function searchHouseholds(households: SearchHousehold[], query: string): SearchHousehold[] {
  const terms = normalizeSearch(query).split(/[,;–—-]+/).map(t => t.trim()).filter(Boolean);
  if (!terms.length) return [];
  return households.filter(h => terms.every(term => {
    const role = /^(bo|me|chu ho|ten)\s+(.+)$/.exec(term);
    if (!role) return [h.headName, ...h.members.map(m => m.fullName)].some(n => normalizeSearch(n).includes(term));
    const [, kind, name] = role;
    if (kind === "chu ho") return normalizeSearch(h.headName).includes(name);
    return h.members.some(m => {
      const rel = normalizeSearch(m.relationship ?? "");
      return normalizeSearch(m.fullName).includes(name) && (kind === "ten" || (kind === "bo" ? ["bo", "cha"].includes(rel) : rel === "me"));
    });
  }));
}
// Relationship labels are relative to the household head, not proof of parentage.
