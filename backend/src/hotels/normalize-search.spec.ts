import { normalizeSearch } from './normalize-search.js';

describe('normalizeSearch', () => {
  it.each([
    ['Đà Nẵng', 'da nang'],
    ['  da nang ', 'da nang'],
    ['TP. Hồ Chí Minh', 'tp ho chi minh'],
    ['100%_*', '100'],
    ['%%', ''],
  ])('turns %j into %j', (input, expected) => {
    expect(normalizeSearch(input)).toBe(expected);
  });
});
