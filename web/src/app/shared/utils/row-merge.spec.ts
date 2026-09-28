import { mergeRowsById, rowsStructurallyEqual } from './row-merge';

interface Target {
  id: string;
  qty: number;
}

interface Row {
  id: string;
  name: string;
  targets: Target[];
  meta: { level: number; tags: string[] };
}

function makeRow(overrides: Partial<Row> = {}): Row {
  return {
    id: '1',
    name: 'Alpha',
    targets: [
      { id: 't1', qty: 1 },
      { id: 't2', qty: 2 },
    ],
    meta: { level: 3, tags: ['a', 'b'] },
    ...overrides,
  };
}

describe('rowsStructurallyEqual', () => {
  it('原始值用 === 比较', () => {
    expect(rowsStructurallyEqual(1, 1)).toBe(true);
    expect(rowsStructurallyEqual('a', 'a')).toBe(true);
    expect(rowsStructurallyEqual(null, null)).toBe(true);
    expect(rowsStructurallyEqual(undefined, undefined)).toBe(true);
    expect(rowsStructurallyEqual(1, '1')).toBe(false);
    expect(rowsStructurallyEqual(0, null)).toBe(false);
  });

  it('普通对象与数组递归比较键集合与对应值', () => {
    expect(rowsStructurallyEqual({ a: { b: [1, 2] } }, { a: { b: [1, 2] } })).toBe(true);
    expect(rowsStructurallyEqual({ a: { b: [1, 2] } }, { a: { b: [1, 3] } })).toBe(false);
    expect(rowsStructurallyEqual([1, [2]], [1, [2]])).toBe(true);
    expect(rowsStructurallyEqual([1, [2]], [1, [2, 3]])).toBe(false);
  });

  it('Date 等其余引用类型用 === 比较', () => {
    const date = new Date('2026-01-01');
    expect(rowsStructurallyEqual(date, date)).toBe(true);
    expect(rowsStructurallyEqual(new Date('2026-01-01'), new Date('2026-01-01'))).toBe(false);
    expect(rowsStructurallyEqual({ d: date }, { d: date })).toBe(true);
    expect(rowsStructurallyEqual({ d: date }, { d: new Date('2026-01-01') })).toBe(false);
  });
});

describe('mergeRowsById', () => {
  it('嵌套数组/对象内容相同（仅引用不同）时复用旧引用', () => {
    const oldRow = makeRow();
    const newRow = makeRow();
    const merged = mergeRowsById([oldRow], [newRow]);

    expect(merged).toHaveLength(1);
    expect(merged[0]).toBe(oldRow);
  });

  it('嵌套数组/对象内容变化时使用新引用', () => {
    const oldRow = makeRow();
    const nestedArrayChanged = makeRow({ targets: [{ id: 't1', qty: 99 }] });
    const nestedObjectChanged = makeRow({ meta: { level: 3, tags: ['a', 'c'] } });

    expect(mergeRowsById([oldRow], [nestedArrayChanged])[0]).toBe(nestedArrayChanged);
    expect(mergeRowsById([oldRow], [nestedObjectChanged])[0]).toBe(nestedObjectChanged);
  });

  it('原始值变化时使用新引用', () => {
    const oldRow = makeRow();
    const newRow = makeRow({ name: 'Beta' });

    expect(mergeRowsById([oldRow], [newRow])[0]).toBe(newRow);
  });

  it('键集合不同时使用新引用', () => {
    const oldRow = makeRow();
    const newRow = { ...makeRow(), extra: true } as Row & { extra: boolean };

    const merged = mergeRowsById([oldRow], [newRow]);
    expect(merged[0]).toBe(newRow);
  });

  it('oldRows 为空时直接返回 newRows', () => {
    const newRows = [makeRow()];
    const merged = mergeRowsById([], newRows);
    expect(merged).toBe(newRows);
  });

  it('输出保持 newRows 顺序，未匹配 id 使用新引用', () => {
    const rowA = makeRow({ id: 'A' });
    const rowB = makeRow({ id: 'B' });
    const newRowB = makeRow({ id: 'B' });
    const rowC = makeRow({ id: 'C', name: 'Gamma' });

    const merged = mergeRowsById([rowA, rowB], [rowC, newRowB]);

    expect(merged.map((r) => r.id)).toEqual(['C', 'B']);
    expect(merged[0]).toBe(rowC);
    expect(merged[1]).toBe(rowB);
  });
});
