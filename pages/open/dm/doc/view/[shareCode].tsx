import { highlightCode } from '@features/fa-admin-pages/components/localPlugins';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlignLeftOutlined, BookOutlined } from '@ant-design/icons';
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { Dm } from "@/types";
import { docApi, docChapterApi, docChapterDetailApi } from "@/services";
import { Button, Empty, FloatButton, Splitter, Switch } from "antd";
import PageTitle from '@features/fa-admin-pages/components/PageTitle';
import { BaseTree, FaUtils, findTreePath, PageLoading, ThemeLayoutContext, type ThemeLayoutContextProps } from "@fa/ui";
import type { Fa } from "@fa/ui";
import { DocLayout } from "@features/fa-doc-pages/layout";
import { ConfigLayoutContext } from "@/layout";
import { isNil } from "lodash";
import { FaToc, FaRichHtmlImgPreview } from '@/components'
import { DocFooterNav } from "@features/fa-doc-pages/components";
import ReaderSearch from '@features/fa-doc-pages/components/reader/ReaderSearch';
import ChapterMatches from '@features/fa-doc-pages/components/reader/ChapterMatches';
import '@features/fa-doc-pages/components/style/reader.scss'


/**
 * 文档外网访问
 * out/dm/doc/view/:id
 * @author xu.pengfei
 * @date 2023/6/30 17:06
 */
export default function PublicDocReaderPage() {
  const { shareCode } = useParams();
  return shareCode ? <SharedReader key={shareCode} shareCode={shareCode} /> : null;
}

function SharedReader({ shareCode }: { shareCode: string }) {
  const { themeDark, setThemeDark } = useContext<ThemeLayoutContextProps>(ThemeLayoutContext);
  const { systemConfig } = useContext(ConfigLayoutContext);
  const refTree = useRef<{ expandKeys: (id: number) => void }>(null);
  const [params, setParams] = useSearchParams();
  const chapter = Number(params.get('chapter'));
  const navigate = useNavigate();
  const [doc, setDoc] = useState<Dm.Doc | null>();
  const [chapterTree, setChapterTree] = useState<Fa.TreeNode<Dm.DocChapter>[]>();
  const [detail, setDetail] = useState<Dm.DocChapterDetail>();
  const [keyword, setKeyword] = useState('');
  const [focusVersion, setFocusVersion] = useState(0);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (FaUtils.isMobile()) {
      navigate(`/h5/dm/doc/view/${shareCode}${window.location.search}`, { replace: true });
      return;
    }
    docApi.outGetByShareCode(shareCode).then(res => setDoc(res.data)).catch(() => setDoc(null));
  }, [shareCode]);

  // 目录与搜索结果共用 URL 中的章节，前进、后退时也保持同步。
  const docChapter = useMemo(() => chapter
    ? findTreePath(chapterTree, node => node.id === chapter).at(-1)?.sourceData
    : chapterTree?.[0]?.sourceData, [chapterTree, chapter]);
  const chapterId = docChapter?.id;
  const docChapterDetail = detail?.id === chapterId ? detail : undefined;

  useEffect(() => {
    setDetail(undefined);
    setReady(false);
    setFailed(false);
    if (!chapterId) return;
    refTree.current?.expandKeys(chapterId);
    let active = true;
    docChapterDetailApi.outGetById(shareCode, chapterId).then(res => {
      if (active) setDetail(res.data);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [shareCode, chapterId, retry]);

  useEffect(() => {
    if (!docChapterDetail) return;
    document.getElementById('fa-doc-div')?.scrollTo(0, 0);
    let active = true;
    highlightCode().then(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [docChapterDetail]);

  function selectChapter(id: number) {
    if (chapterId === id) {
      refTree.current?.expandKeys(id);
      setFocusVersion(v => v + 1);
    }
    if (chapter !== id) setParams({ chapter: String(id) });
  }

  const article = useMemo(() => docChapterDetail && (
    <article className="doc-reader-article line-numbers" id={`fa-doc-main-${docChapterDetail.id}`}
      dangerouslySetInnerHTML={{ __html: docChapterDetail.content }} />
  ), [docChapterDetail]);

  if (isNil(systemConfig)) return <PageLoading />

  if (doc === undefined) return <PageLoading />
  if (doc === null) return <Empty description="文档不存在"/>
  if (!doc.isPublic) return <Empty description="文档不存在"/>

  return (
    <DocLayout doc={doc}>
      <PageTitle name={doc.name} site={systemConfig.title} />

      <div className="fa-full-content doc-reader-page doc-public-page">
        <header className="doc-public-header">
          <BookOutlined aria-hidden />
          <strong className="doc-public-title" title={doc.name}>{doc.name}</strong>
          <Switch aria-label="切换亮暗主题" checkedChildren="暗色" unCheckedChildren="亮色" checked={themeDark} onChange={setThemeDark} />
        </header>

        <div className="doc-public-body">
          <Splitter className="doc-reader-layout">
            <Splitter.Panel defaultSize={268} min={240} max={340}>
              <aside className="doc-reader-sidebar" aria-label="文档目录">
                <div className="doc-reader-identity"><h2>章节目录</h2></div>
                <ReaderSearch shareCode={shareCode} chapterId={chapterId} onSelect={selectChapter} onKeyword={setKeyword} />
                <div className="doc-reader-tree-wrap">
                  <BaseTree
                    ref={refTree}
                    rootName="全部"
                    showOprBtn={false}
                    showTopBtn={false}
                    onSelect={(keys: number[]) => { if (keys.length) selectChapter(Number(keys[0])); }}
                    onGetTree={setChapterTree}
                    serviceName="章节"
                    serviceApi={{
                      ...docChapterApi,
                      allTree: () => docChapterApi.outGetTree(shareCode)
                    }}
                    selectedKeys={docChapter ? [docChapter.id] : []}
                    draggable={false}
                    extraEffectArgs={[shareCode]}
                  />
                </div>

                <dl className="doc-reader-meta">
                  <div><dt>创建者</dt><dd title={doc.crtName}>{doc.crtName || '—'}</dd></div>
                  <div><dt>创建时间</dt><dd title={doc.crtTime}>{doc.crtTime || '—'}</dd></div>
                </dl>
              </aside>
            </Splitter.Panel>

            <Splitter.Panel>
              <main className="doc-reader-workspace">
                <div className="doc-reader-content">
                  <div className="doc-reader-main">
                    {docChapter && (
                      <header className="doc-reader-chapter-header">
                        <h1 id="fa-doc-title" title={docChapter.name}>{docChapter.name}</h1>
                        {keyword && ready && docChapterDetail && <ChapterMatches key={focusVersion}
                          articleId={`fa-doc-main-${docChapterDetail.id}`} keyword={keyword} />}
                      </header>
                    )}
                    <div id="fa-doc-div" className="doc-reader-scroll">
                      <div className="doc-reader-paper">
                        {docChapter ? (
                          failed ? <Empty description="章节加载失败">
                            <Button onClick={() => setRetry(v => v + 1)}>重试</Button>
                          </Empty> : docChapterDetail && (
                            <>
                              {article}
                              <footer className="doc-public-update">
                                <span>{docChapterDetail.updName || '—'}</span>
                                <span>更新于 {docChapterDetail.updTime || '—'}</span>
                              </footer>
                              <nav className="doc-reader-chapter-nav" aria-label="章节切换">
                                <DocFooterNav
                                  shareCode={shareCode}
                                  docChapterId={docChapter.id}
                                  chapterTree={chapterTree}
                                  parentChapterTree
                                  onClickItem={item => selectChapter(item.id)}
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
                      {docChapterDetail ? <FaToc parentDomId="fa-doc-div" domId={`fa-doc-main-${docChapterDetail.id}`} /> : <span className="doc-reader-toc-placeholder">选择章节后查看</span>}
                    </div>
                  </aside>
                </div>
                {docChapterDetail && <FaRichHtmlImgPreview domId={`fa-doc-main-${docChapterDetail.id}`} />}
                {docChapterDetail && <FloatButton.BackTop target={() => document.getElementById('fa-doc-div')!} />}
              </main>
            </Splitter.Panel>
          </Splitter>
        </div>
      </div>
    </DocLayout>
  )
}
