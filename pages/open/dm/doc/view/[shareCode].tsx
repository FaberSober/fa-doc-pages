import { highlightCode } from '@features/fa-admin-pages/components/localPlugins';
import { useContext, useEffect, useRef, useState } from 'react';
import { AlignLeftOutlined, BookOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from "react-router-dom";
import type { Dm } from "@/types";
import { docApi, docChapterApi, docChapterDetailApi } from "@/services";
import { Empty, FloatButton, Splitter, Switch } from "antd";
import PageTitle from '@features/fa-admin-pages/components/PageTitle';
import { BaseTree, FaFlexRestLayout, FaUtils, PageLoading, ThemeLayoutContext, useApiLoading, useQs } from "@fa/ui";
import type { Fa } from "@fa/ui";
import { DocLayout } from "@features/fa-doc-pages/layout";
import { ConfigLayoutContext } from "@/layout";
import { isNil } from "lodash";
import { FaToc, FaRichHtmlImgPreview } from '@/components'
import { DocFooterNav } from "@features/fa-doc-pages/components";
import '@features/fa-doc-pages/components/style/reader.scss'


/**
 * 文档外网访问
 * out/dm/doc/view/:id
 * @author xu.pengfei
 * @date 2023/6/30 17:06
 */
export default function PublicDocReaderPage() {
  const { themeDark, setThemeDark } = useContext(ThemeLayoutContext);

  const refTree = useRef<any>()
  const {shareCode} = useParams()
  const search = useQs();

  const navigate = useNavigate();
  const {systemConfig} = useContext(ConfigLayoutContext)

  const [doc, setDoc] = useState<Dm.Doc>()
  const [docChapter, setDocChapter] = useState<Dm.DocChapter>();
  const [docChapterDetail, setDocChapterDetail] = useState<Dm.DocChapterDetail>();
  // 复用左侧目录已加载的章节树，避免章节导航重复请求
  const [chapterTree, setChapterTree] = useState<Fa.TreeNode<Dm.DocChapter>[]>();

  const loading = useApiLoading(docApi.getUrl(`outGetByShareCode/${shareCode}`))

  useEffect(() => {
    if (FaUtils.isMobile()) {
      let url = `/h5/dm/doc/view/${shareCode}`
      if (search && search.chapter && !Number.isNaN(search.chapter)) {
        url += `?chapter=${search.chapter}`
      }
      navigate(url)
      return;
    }

    setDoc(undefined)
    setDocChapter(undefined)
    setDocChapterDetail(undefined)

    docApi.outGetByShareCode(shareCode!).then(res => {
      setDoc(res.data)

      if (search && search.chapter && !Number.isNaN(search.chapter)) {
        docChapterApi.outGetById(shareCode!, Number(search.chapter)).then(res => {
          setDocChapter(res.data)
          getDocChapterDetail(res.data.id)
          // 初始打开，展开对应的Tree节点
          setTimeout(() => {
            if (refTree.current) {
              refTree.current.expandKeys(res.data.id)
            }
          }, 300)
        })
      } else {
        docChapterApi.outPage(shareCode!, { pageSize: 1, query: { parentId: 0 }, sorter: 'sort ASC' }).then(res1 => {
          if (res1.data && res1.data.rows && res1.data.rows[0]) {
            setDocChapter(res1.data.rows[0])
            getDocChapterDetail(res1.data.rows[0].id)
          }
        })
      }
    })
  }, [shareCode])

  function onTreeSelect(keys: any[], event: any) {
    if (keys.length === 0) return;
    handleClickDocChapter(event.node.sourceData);
  }

  function handleClickDocChapter(chapter: Dm.DocChapter) {
    setDocChapter(chapter);
    // 查询章节详情
    getDocChapterDetail(chapter.id)
    navigate(window.location.pathname + "?chapter=" + chapter.id)
    // 展开Tree对应的节点
    if (refTree.current) {
      refTree.current.expandKeys(chapter.id)
    }
  }

  // 查询章节详情
  function getDocChapterDetail(chapterId: number) {
    docChapterDetailApi.outGetById(shareCode!, chapterId).then(res => {
      FaUtils.scrollToTop(document.getElementById('fa-doc-div')!)
      setDocChapterDetail(res.data)
      // 代码高亮
      setTimeout(() => {
        void highlightCode();
      }, 100)
    })
  }

  if (loading) return <PageLoading />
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
            <Splitter.Panel defaultSize={232} min={200} max={340}>
              <aside className="doc-reader-sidebar" aria-label="文档目录">
                <div className="doc-reader-identity"><h2>章节目录</h2></div>
                <FaFlexRestLayout>
                  <BaseTree
                    ref={refTree}
                    rootName="全部"
                    showOprBtn={false}
                    showTopBtn={false}
                    onSelect={onTreeSelect}
                    onGetTree={setChapterTree}
                    serviceName="章节"
                    serviceApi={{
                      ...docChapterApi,
                      allTree: () => docChapterApi.outGetTree(shareCode!)
                    }}
                    selectedKeys={docChapter ? [docChapter.id] : []}
                    draggable={false}
                    extraEffectArgs={[shareCode]}
                  />
                </FaFlexRestLayout>

                <dl className="doc-reader-meta">
                  <div><dt>创建者</dt><dd title={doc.crtName}>{doc.crtName || '—'}</dd></div>
                  <div><dt>创建时间</dt><dd title={doc.crtTime}>{doc.crtTime || '—'}</dd></div>
                </dl>
              </aside>
            </Splitter.Panel>

            <Splitter.Panel>
              <main className="doc-reader-workspace">
                <div className="doc-reader-content">
                  <div id="fa-doc-div" className="doc-reader-scroll">
                    <div className="doc-reader-paper">
                      {docChapter ? (
                        <>
                          <header className="doc-reader-chapter-header"><h1 id="fa-doc-title">{docChapter.name}</h1></header>
                          {docChapterDetail && (
                            <>
                              <article
                                className="doc-reader-article line-numbers"
                                id={`fa-doc-main-${docChapterDetail.id}`}
                                dangerouslySetInnerHTML={{__html: docChapterDetail.content}}
                              />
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
                                  onClickItem={handleClickDocChapter}
                                />
                              </nav>
                            </>
                          )}
                        </>
                      ) : <div className="doc-reader-empty"><Empty description="请选择左侧章节开始阅读" /></div>}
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
