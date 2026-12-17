import { FileSearchOutlined, SearchOutlined } from '@ant-design/icons';
import { DragModal } from '@fa/ui';
import { docApi } from '@features/fa-doc-pages/services';
import type { Dm } from '@features/fa-doc-pages/types';
import { Button, Empty, Flex, Input, Pagination, Segmented, Select, Spin, Typography, theme } from 'antd';
import { useEffect, useRef, useState } from 'react';

const initial: Dm.DocSearchQuery = { keyword: '', scope: 'ALL', newest: false, current: 1, pageSize: 10 };
const scopes = [
  { label: '全部', value: 'ALL' },
  { label: '文档', value: 'DOC' },
  { label: '章节', value: 'CHAPTER' },
  { label: '正文', value: 'CONTENT' },
];

export default function DocSearchModal({ onOpen }: { onOpen: (hit: Dm.DocSearchHit) => void }) {
  const { token } = theme.useToken();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [query, setQuery] = useState(initial);
  const [hits, setHits] = useState<Dm.DocSearchHit[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !query.keyword) return;
    let active = true;
    setLoading(true);
    setFailed(false);
    setHits([]);
    setTotal(0);
    list.current?.scrollTo(0, 0);
    docApi.search(query).then(({ data }) => {
      if (!active) return;
      setHits(data.rows);
      setTotal(Number(data.pagination.total));
    }).catch(() => {
      if (active) setFailed(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [open, query]);

  function reset() {
    setInput('');
    setQuery(initial);
    setHits([]);
    setTotal(0);
    setLoading(false);
    setFailed(false);
  }

  function submit() {
    if (input.trim()) setQuery({ ...query, keyword: input.trim(), current: 1 });
  }

  const terms = query.keyword.split(/\s+/).filter(Boolean).sort((a, b) => b.length - a.length);
  const pattern = terms.length ? new RegExp(`(${terms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'igu') : null;
  function highlight(text: string) {
    return pattern ? text.split(pattern).map((part, i) => i % 2
      ? <mark key={i} style={{ color: token.colorText, background: token.colorWarningBgHover }}>{part}</mark>
      : part) : text;
  }

  return <>
    <Button icon={<FileSearchOutlined />} onClick={() => setOpen(true)}>全文搜索</Button>
    <DragModal title="全文搜索" width={780} open={open} footer={null} onCancel={() => setOpen(false)}
      bodyStyle={{ display: 'flex', flexDirection: 'column', gap: 12, height: 'min(64vh, 660px)' }}>
      <>
        <Flex gap={8}>
          <Input autoFocus allowClear value={input} maxLength={200} placeholder="搜索所有有权访问的文档，多个关键词用空格分隔"
            onChange={e => e.target.value ? setInput(e.target.value) : reset()}
            onPressEnter={e => { if (!e.nativeEvent.isComposing) submit(); }} />
          <Button type="primary" icon={<SearchOutlined />} disabled={!input.trim()}
            onClick={submit}>搜索</Button>
          <Button onClick={reset}>重置</Button>
        </Flex>
        <Flex justify="space-between" wrap gap={8}>
          <Segmented options={scopes} value={query.scope}
            onChange={scope => setQuery({ ...query, scope: scope as Dm.DocSearchQuery['scope'], current: 1 })} />
          <Select aria-label="排序" value={query.newest ? 'time' : 'rank'} style={{ width: 124 }}
            options={[{ label: '相关性优先', value: 'rank' }, { label: '最近更新', value: 'time' }]}
            onChange={value => setQuery({ ...query, newest: value === 'time', current: 1 })} />
        </Flex>
        <div ref={list} style={{ flex: 1, overflow: 'auto', overflowWrap: 'anywhere' }}>
          {loading ? <Flex justify="center"><Spin /></Flex> : hits.length === 0
            ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={failed ? '搜索失败，请重试' : query.keyword ? '未找到匹配的文档或章节' : '输入关键词搜索文档名、章节名和正文'} />
            : hits.map(hit => (
              <article key={`${hit.docId}-${hit.chapterId ?? 'doc'}`} style={{ paddingBlock: 10, borderBottom: `1px solid ${token.colorSplit}` }}>
                <Flex gap={8} justify="space-between" align="baseline" wrap>
                  <Button type="link" style={{ padding: 0, height: 'auto', fontWeight: 600, whiteSpace: 'normal', textAlign: 'left', maxWidth: '100%' }} onClick={() => { setOpen(false); onOpen(hit); }}>
                    <span>{highlight(hit.chapterName ?? hit.docName)}</span>
                  </Button>
                  <Typography.Text type="secondary" style={{ fontSize: token.fontSizeSM }}>{hit.updatedAt}</Typography.Text>
                </Flex>
                {hit.chapterId && <Typography.Text type="secondary">{hit.docName}{hit.path && ` / ${hit.path}`}</Typography.Text>}
                {hit.summary && <div style={{ marginTop: 4 }}>{highlight(hit.summary)}</div>}
              </article>
            ))}
        </div>
        {total > 0 && <Pagination size="small" current={query.current} pageSize={query.pageSize} total={total}
          showTotal={count => `共 ${count} 条`} showSizeChanger={false}
          onChange={current => setQuery({ ...query, current })} />}
      </>
    </DragModal>
  </>;
}
