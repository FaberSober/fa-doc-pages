import { highlightCode } from '@features/fa-admin-pages/components/localPlugins';
import {type Key, useEffect, useId, useMemo, useState} from 'react';
import {AlignLeftOutlined, BookOutlined} from '@ant-design/icons';
import {useParams, useSearchParams} from "react-router-dom";
import type {Dm} from "@features/fa-doc-pages/types";
import {docApi, docChapterApi, docChapterDetailApi} from "@features/fa-doc-pages/services";
import {Empty, FloatButton, Splitter, Tag} from "antd";
import {PageLoading, useApiLoading} from "@fa/ui";
import {FolderTree, useTreeData} from "@features/fa-admin-pages/components";
import {DocLayout} from "@features/fa-doc-pages/layout";
import { FaRichHtmlImgPreview, FaToc } from '@/components'
import ReaderSearch from '@features/fa-doc-pages/components/reader/ReaderSearch';
import ChapterMatches from '@features/fa-doc-pages/components/reader/ChapterMatches';
import DocFooterNav from "@features/fa-doc-pages/components/helper/DocFooterNav";
import '@features/fa-doc-pages/components/style/reader.scss'


/**
 * 文档内网访问
 * out/dm/doc/view/:id
 * @author xu.pengfei
 * @date 2023/6/30 17:06
 */
export default function DocReaderPage() {
  const {id} = useParams()
  const [params] = useSearchParams()
  // 管理端按完整 URL 缓存阅读页，切换标签时保留各自的阅读位置。
  const [initialChapter] = useState(() => Number(params.get('chapter')));
  const scrollId = 'doc-reader-' + useId().replace(/:/g, '');

  const [doc, setDoc] = useState<Dm.Doc>()
  const [docChapter, setDocChapter] = useState<Dm.DocChapter>();
  const [docChapterDetail, setDocChapterDetail] = useState<Dm.DocChapterDetail>();

  const [keyword, setKeyword] = useState('');
  const [expanded, setExpanded] = useState<Key[]>();
  const [ready, setReady] = useState(false);
  const [focusVersion, setFocusVersion] = useState(0);

  const chapterTreeApi = useMemo(
    () => ({
      allTree: () => docChapterApi.getTree({ query: { docId: id } }),
      remove: (chapterId: number) => docChapterApi.remove(chapterId),
      changePos: (changes: any) => docChapterApi.changePos(changes),
    }),
    [id],
  );
  const chapterTree = useTreeData<Dm.DocChapter, number>(chapterTreeApi);

  const loading = useApiLoading(docApi.getUrl(`getMineById/${id}`))

  useEffect(() => {
    let active = true;
    setDoc(undefined);
    setDocChapter(undefined);
    setDocChapterDetail(undefined);
    setExpanded(undefined);
    setKeyword('');
    docApi.getMineById(Number(id)).then(res => {
      if (active) setDoc(res.data);
    });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!doc) return;
    setDocChapter(undefined);
    const query = initialChapter ? { docId: doc.id, id: initialChapter } : { docId: doc.id, parentId: 0 };
    let active = true;
    docChapterApi.page({ pageSize: 1, query, sorter: 'sort ASC' }).then(res => {
      if (active) setDocChapter(selected => selected ?? res.data.rows[0]);
    });
    return () => { active = false; };
  }, [doc, initialChapter]);

  const chapterId = docChapter?.id;
  useEffect(() => {
    setDocChapterDetail(undefined);
    setReady(false);
    if (!chapterId) return;
    let active = true;
    docChapterDetailApi.getById(chapterId).then(res => {
      if (active) setDocChapterDetail(res.data);
    });
    return () => { active = false; };
  }, [chapterId]);

  const detail = docChapterDetail?.id === chapterId ? docChapterDetail : undefined;
  const articleId = `${scrollId}-article-${chapterId}`;
  useEffect(() => {
    document.getElementById(scrollId)?.scrollTo(0, 0);
    if (!detail) return;
    const root = document.getElementById(articleId);
    // 首次按需加载 Prism，后续仅处理本页，保留其他阅读页的命中标记。
    if (root?.querySelector('code') && !window.Prism) {
      let active = true;
      highlightCode().then(() => { if (active) setReady(true); });
      return () => { active = false; };
    }
    if (root) window.Prism?.highlightAllUnder(root);
    setReady(true);
    return undefined;
  }, [detail, articleId, scrollId]);

  function onSelectChapter(value?: number) {
    const chapter = chapterTree.list.find(item => item.id === value);
    if (!chapter) return;
    if (value === chapterId) setFocusVersion(v => v + 1);
    setDocChapter(chapter);
    if (expanded) {
      const ancestors = new Set<number>();
      let parent = chapter.parentId;
      while (parent && !ancestors.has(parent)) {
        ancestors.add(parent);
        parent = chapterTree.list.find(item => item.id === parent)?.parentId ?? 0;
      }
      setExpanded([...new Set([...expanded, ...ancestors])]);
    }
  }

  // 让正文节点在搜索、分页和目录切换期间保持稳定。
  const article = useMemo(() => detail && (
    <article className="doc-reader-article line-numbers" id={articleId}
      dangerouslySetInnerHTML={{ __html: detail.content }} />
  ), [detail, articleId]);

  if (loading && !doc) return <PageLoading />

  if (doc === undefined) return <Empty description="文档不存在或无访问权限"/>

  return (
    <DocLayout doc={doc}>
      <div className="doc-reader-page">
          <Splitter className="doc-reader-layout">
            <Splitter.Panel defaultSize={268} min={240} max="50%" collapsible style={{ overflow: 'hidden' }}>
              <aside className="doc-reader-sidebar" aria-label="文档目录">
                <div className="doc-reader-tree-wrap">
                  <FolderTree
                    title={
                      <span className="doc-reader-identity-inline">
                        <BookOutlined className="doc-reader-identity-icon" />
                        <span className="doc-reader-identity-title" title={doc.name}>{doc.name}</span>
                        <Tag color={doc.isPublic ? 'success' : 'default'}>{doc.isPublic ? '公开' : '私有'}</Tag>
                      </span>
                    }
                    filterBar={<ReaderSearch key={doc.id} docId={doc.id} chapterId={chapterId}
                      onSelect={onSelectChapter} onKeyword={setKeyword} />}
                    expandedKeys={expanded}
                    onExpand={setExpanded}
                    tree={chapterTree}
                    value={docChapter?.id}
                    onChange={onSelectChapter}
                    itemLabel="章节"
                    showTreeControls
                    readOnly
                    draggable={false}
                  />
                </div>

                <dl className="doc-reader-meta">
                  <div><dt>创建者</dt><dd title={doc.crtName}>{doc.crtName || '—'}</dd></div>
                  <div><dt>创建时间</dt><dd title={doc.crtTime}>{doc.crtTime || '—'}</dd></div>
                </dl>
              </aside>
            </Splitter.Panel>

            <Splitter.Panel style={{ overflow: 'hidden' }}>
              <main className="doc-reader-workspace">
                <div className="doc-reader-content">
                  <div className="doc-reader-main">
                    {docChapter && (
                      <header className="doc-reader-chapter-header">
                        <h1 title={docChapter.name}>{docChapter.name}</h1>
                        {keyword && detail && ready && <ChapterMatches key={focusVersion}
                          articleId={articleId} keyword={keyword} />}
                      </header>
                    )}
                    <div id={scrollId} className="doc-reader-scroll">
                      <div className="doc-reader-paper">
                        {docChapter ? (
                          detail && (
                            <>
                              {article}
                              <nav className="doc-reader-chapter-nav" aria-label="章节切换">
                                <DocFooterNav
                                  docId={doc.id}
                                  docChapterId={docChapter.id}
                                  chapterTree={chapterTree.nodes}
                                  parentChapterTree
                                  onClickItem={item => onSelectChapter(item.id)}
                                />
                              </nav>
                            </>
                          )
                        ) : <div className="doc-reader-empty"><Empty description="请选择左侧章节开始阅读" /></div>}
                      </div>
                    </div>
                  </div>
                  <aside className="doc-reader-toc" aria-label="本页目录">
                    <div className="doc-reader-toc-heading"><AlignLeftOutlined /><span>本页目录</span></div>
                    <div className="doc-reader-toc-body">
                      {detail ? <FaToc parentDomId={scrollId} domId={articleId} /> : <span className="doc-reader-toc-placeholder">选择章节后查看</span>}
                    </div>
                  </aside>
                </div>
                {detail && <FaRichHtmlImgPreview domId={articleId} />}
                {detail && <FloatButton.BackTop target={() => document.getElementById(scrollId)!} />}
              </main>
            </Splitter.Panel>
          </Splitter>
      </div>
    </DocLayout>
  )
}
