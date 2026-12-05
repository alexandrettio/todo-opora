// A planned project includes its descendants even when their schedule has no
// separate inherited entry (for example, in month and quarter plans).
export function includedPlanItems(
  items: { id: string; parent: string | null }[],
  plannedIds: Iterable<string>,
): Set<string> {
  const included = new Set(plannedIds);
  const children = new Map<string, string[]>();
  for (const item of items) {
    if (!item.parent) continue;
    const siblings = children.get(item.parent) || [];
    siblings.push(item.id);
    children.set(item.parent, siblings);
  }
  const queue = [...included];
  for (let index = 0; index < queue.length; index++) {
    for (const id of children.get(queue[index]) || []) {
      if (included.has(id)) continue;
      included.add(id);
      queue.push(id);
    }
  }
  return included;
}
