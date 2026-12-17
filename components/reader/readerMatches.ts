export function searchPattern(keyword: string) {
  const terms = keyword.split(/\s+/).filter(Boolean).sort((a, b) => b.length - a.length);
  return terms.length ? new RegExp(`(${terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'igu') : null;
}

// 同一段内的行内标签不打断匹配。一个命中可跨多个文本节点，导航时只计一次。
export function matchParts(parts: string[], pattern: RegExp) {
  const matches: { index: number; start: number; end: number }[][] = [];
  let index = 0;
  let offset = 0;
  for (const hit of parts.join('').matchAll(pattern)) {
    const fragments = [];
    const end = hit.index + hit[0].length;
    while (offset < end) {
      const next = offset + parts[index].length;
      if (next > hit.index) {
        fragments.push({ index, start: Math.max(hit.index - offset, 0), end: Math.min(end, next) - offset });
      }
      if (next >= end) break;
      offset = next;
      index++;
    }
    matches.push(fragments);
  }
  return matches;
}

export function markArticle(article: HTMLElement, keyword: string) {
  const pattern = searchPattern(keyword);
  const groups: HTMLElement[][] = [];
  if (!pattern) return groups;
  const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const runs: Text[][] = [];
  let run: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Element && node.matches('br,hr')) run = [];
    if (!(node instanceof Text) || !node.length) continue;
    const block = 'p,div,li,h1,h2,h3,h4,h5,h6,td,th,pre,blockquote';
    if (!run.length || run[0].parentElement?.closest(block) !== node.parentElement?.closest(block)) {
      run = [];
      runs.push(run);
    }
    run.push(node);
  }
  for (const nodes of runs) {
    const matches = matchParts(nodes.map(node => node.data), pattern);
    // 从后向前拆分，前面的偏移量保持不变。
    const marks = matches.reverse().map(parts => parts.map(({ index, start, end }) => {
      const text = nodes[index];
      if (end < text.length) text.splitText(end);
      const fragment = start ? text.splitText(start) : text;
      const mark = document.createElement('mark');
      mark.className = 'doc-reader-match';
      fragment.replaceWith(mark);
      mark.append(fragment);
      return mark;
    }));
    groups.push(...marks.reverse());
  }
  return groups;
}

export function clearMatches(groups: HTMLElement[][]) {
  const parents = new Set<HTMLElement>();
  for (const group of groups) {
    for (const mark of group) {
      if (mark.parentElement) parents.add(mark.parentElement);
      mark.replaceWith(...Array.from(mark.childNodes));
    }
  }
  for (const parent of parents) parent.normalize();
}
