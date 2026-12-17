import { expect, it } from 'vitest';
import { matchParts, searchPattern } from './readerMatches';

it('跨行内标签的命中只算一次，保留相邻重复命中和原始偏移量', () => {
  expect(matchParts(['📚数', '据', '库数据库'], searchPattern('数据库')!)).toEqual([
    [{ index: 0, start: 2, end: 3 }, { index: 1, start: 0, end: 1 }, { index: 2, start: 0, end: 1 }],
    [{ index: 2, start: 1, end: 4 }],
  ]);
});

it('多个词按字面匹配，重叠时长词优先，空搜索和未命中不标记', () => {
  const pattern = searchPattern('a A+B %_! [x]')!;
  expect(matchParts(['a+b %_! [x]'], pattern)).toHaveLength(3);
  expect(matchParts(['找不到'], pattern)).toEqual([]);
  expect(searchPattern('   ')).toBeNull();
});
