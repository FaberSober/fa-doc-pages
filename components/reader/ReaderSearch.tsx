import { docApi } from '@features/fa-doc-pages/services';
import type { Dm } from '@features/fa-doc-pages/types';
import { Empty, Input, Pagination, Segmented, Spin } from 'antd';
import { useEffect, useState } from 'react';
import { searchPattern } from './readerMatches';

type Props = ({ docId: number; shareCode?: never } | { shareCode: string; docId?: never }) & {
  chapterId?: number;
  onSelect: (chapterId: number) => void;
  onKeyword: (keyword: string) => void;
}

export default function ReaderSearch({ docId, shareCode, chapterId, onSelect, onKeyword }: Props) {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState({ keyword: '', current: 1 });
  const [results, setResults] = useState(false);
  const [page, setPage] = useState<{ rows: Dm.DocSearchHit[]; total: number }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!query.keyword) return;
    let active = true;
    setPage(undefined);
    setFailed(false);
    const params: Dm.DocSearchQuery = { ...query, scope: 'ALL', newest: false, pageSize: 10 };
    const request = shareCode !== undefined ? docApi.outSearch(shareCode, params) : docApi.search({ ...params, docId });
    request.then(({ data }) => {
      if (active) setPage({ rows: data.rows, total: Number(data.pagination.total) });
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [docId, shareCode, query]);

  function search(value: string) {
    const keyword = value.trim();
    setQuery({ keyword, current: 1 });
    setResults(Boolean(keyword));
    onKeyword(keyword);
  }

  const pattern = searchPattern(query.keyword);
  function highlight(text?: string) {
    return pattern && text ? text.split(pattern).map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part) : text;
  }

  return <>
    <div className="doc-reader-search">
      <Input.Search allowClear placeholder="搜索本文档" aria-label="搜索本文档" maxLength={200} value={input}
        onChange={event => {
          const value = event.target.value;
          setInput(value);
          if (!value.trim() && query.keyword) search('');
        }}
        onSearch={search} />
      {query.keyword && <Segmented block size="small" value={results ? 'hits' : 'tree'}
        options={[{ value: 'tree', label: '目录' }, { value: 'hits', label: page ? `结果 (${page.total})` : '搜索结果' }]}
        onChange={value => setResults(value === 'hits')} />}
    </div>
    {results && <div className="doc-reader-results">
      {failed ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="搜索失败，请重试" />
        : !page ? <Spin /> : !page.total ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="本文档中没有匹配的章节" />
        : <div className="doc-reader-results-list" key={query.current}>
          {page.rows.map(hit => (
            <button type="button" key={hit.chapterId} aria-current={chapterId === hit.chapterId}
              onClick={() => onSelect(hit.chapterId!)}>
              <strong>{highlight(hit.chapterName)}</strong>
              {hit.path && <small>{hit.path}</small>}
              {hit.summary && <span>{highlight(hit.summary)}</span>}
            </button>
          ))}
        </div>}
      {page && page.total > 10 && <Pagination size="small" simple current={query.current} total={page.total}
        onChange={current => setQuery({ ...query, current })} />}
    </div>}
  </>;
}
