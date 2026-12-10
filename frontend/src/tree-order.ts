export type TreeItem = { id: string; parent: string | null };

export type OrderedTreeItem<T> = { item: T; depth: number };

// Flatten visible items into depth-first tree order. Parents that are missing
// from the current filtered list leave their children at the root; malformed
// cycles still show every item exactly once.
export function orderTree<T>(
  items: T[],
  getTreeItem: (item: T) => TreeItem,
  compare: (a: T, b: T) => number = () => 0,
): OrderedTreeItem<T>[] {
  const byId = new Map(items.map((item) => [getTreeItem(item).id, item]));
  const children = new Map<string, T[]>();
  const roots: T[] = [];

  for (const item of items) {
    const node = getTreeItem(item);
    if (node.parent && node.parent !== node.id && byId.has(node.parent)) {
      const siblings = children.get(node.parent) || [];
      siblings.push(item);
      children.set(node.parent, siblings);
    } else {
      roots.push(item);
    }
  }

  const ordered: OrderedTreeItem<T>[] = [];
  const visited = new Set<string>();
  const visit = (item: T, depth: number) => {
    const id = getTreeItem(item).id;
    if (visited.has(id)) return;
    visited.add(id);
    ordered.push({ item, depth });
    for (const child of [...(children.get(id) || [])].sort(compare))
      visit(child, depth + 1);
  };
  for (const root of [...roots].sort(compare)) visit(root, 0);
  // A cycle has no root; emit any remaining rows once rather than hiding them.
  for (const item of [...items].sort(compare)) visit(item, 0);
  return ordered;
}
