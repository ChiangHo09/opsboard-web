function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function rowsStructurallyEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;

  if (Array.isArray(a) && Array.isArray(b)) {
    const arrA: unknown[] = a;
    const arrB: unknown[] = b;
    if (arrA.length !== arrB.length) return false;
    return arrA.every((item, index) => rowsStructurallyEqual(item, arrB[index]));
  }

  if (isPlainObject(a) && isPlainObject(b)) {
    const aKeys = Object.keys(a);
    const bKeys = Object.keys(b);
    if (aKeys.length !== bKeys.length) return false;
    return aKeys.every(
      (key) =>
        Object.prototype.hasOwnProperty.call(b, key) && rowsStructurallyEqual(a[key], b[key])
    );
  }

  return false;
}

export function mergeRowsById<T extends { id: string }>(oldRows: T[], newRows: T[]): T[] {
  if (oldRows.length === 0) return newRows;
  const oldMap = new Map<string, T>();
  for (const row of oldRows) {
    oldMap.set(row.id, row);
  }

  return newRows.map((newRow) => {
    const oldRow = oldMap.get(newRow.id);
    return oldRow && rowsStructurallyEqual(oldRow, newRow) ? oldRow : newRow;
  });
}
