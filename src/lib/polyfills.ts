// The EPUB engine groups things with these. Safari only has them from 17.4.
type Grouper = (value: unknown, index: number) => PropertyKey;

Object.groupBy ??= ((items: Iterable<unknown>, key: Grouper) => {
  const groups: Record<PropertyKey, unknown[]> = Object.create(null);
  let i = 0;
  for (const item of items) (groups[key(item, i++)] ??= []).push(item);
  return groups;
}) as typeof Object.groupBy;

Map.groupBy ??= ((items: Iterable<unknown>, key: (value: unknown, index: number) => unknown) => {
  const groups = new Map<unknown, unknown[]>();
  let i = 0;
  for (const item of items) {
    const k = key(item, i++);
    if (groups.has(k)) groups.get(k)!.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}) as typeof Map.groupBy;

export {};
