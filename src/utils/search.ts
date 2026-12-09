export function normalizeTurkishForSearch(value: string): string {
  return value
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function matchesSearch(
  fields: Array<string | undefined | null>,
  query: string
): boolean {
  const trimmed = query.trim();
  if (!trimmed) return true;

  const queryTr = trimmed.toLocaleLowerCase('tr-TR');
  const queryFolded = normalizeTurkishForSearch(trimmed);

  return fields.some((field) => {
    if (!field) return false;
    if (field.toLocaleLowerCase('tr-TR').includes(queryTr)) return true;
    return normalizeTurkishForSearch(field).includes(queryFolded);
  });
}
