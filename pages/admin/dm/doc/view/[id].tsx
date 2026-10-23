import {useEffect, useState} from 'react';
import {AlignLeftOutlined} from '@ant-design/icons';
import {useParams} from "react-router-dom";
import type {Dm} from "@features/fa-doc-pages/types";
import {docApi, docChapterApi, docChapterDetailApi} from "@features/fa-doc-pages/services";
import {Empty, FloatButton, Splitter, Tag} from "antd";
import {BaseTree, FaFlexRestLayout, FaUtils, PageLoading, useApiLoading} from "@fa/ui";
import type {Fa} from "@fa/ui";
import {DocLayout} from "@features/fa-doc-pages/layout";
import { FaRichHtmlImgPreview, FaToc } from '@/components'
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

  const [doc, setDoc] = useState<Dm.Doc>()
  const [docChapter, setDocChapter] = useState<Dm.DocChapter>();
  const [docChapterDetail, setDocChapterDetail] = useState<Dm.DocChapterDetail>();
  // 复用左侧目录已加载的章节树，供上下两个章节导航使用，避免重复请求
  const [chapterTree, setChapterTree] = useState<Fa.TreeNode<Dm.DocChapter>[]>();

  const loading = useApiLoading(docApi.getUrl(`getMineById/${id}`))

  useEffect(() => {
    setDoc(undefined)
    setDocChapter(undefined)
    setDocChapterDetail(undefined)

    docApi.getMineById(Number(id)).then(res => {
      setDoc(res.data)

      // 首章按章节 sort 升序打开，与公开页/H5 保持一致
      docChapterApi.page({ pageSize: 1, query: { docId: res.data.id, parentId: 0 }, sorter: 'sort ASC' }).then(res1 => {
        if (res1.data && res1.data.rows && res1.data.rows[0]) {
          handleClickDocChapter(res1.data.rows[0])
        }
      })
    })
  }, [id])

  function onTreeSelect(keys: any[], event: any) {
    if (keys.length === 0) return;
    handleClickDocChapter(event.node.sourceData);
  }

  function handleClickDocChapter(chapter: Dm.DocChapter) {
    setDocChapter(chapter);
    // 查询章节详情
    docChapterDetailApi.getById(chapter.id).then(res => {
      FaUtils.scrollToTop(document.getElementById('fa-doc-div')!)
      setDocChapterDetail(res.data)
      // 代码高亮
      setTimeout(() => {
        if (window.Prism) {
          window.Prism.highlightAll()
        }
      }, 100)
    })
  }

  if (loading) return <PageLoading />

  if (doc === undefined) return <Empty description="文档不存在或无访问权限"/>

  return (
    <DocLayout doc={doc}>
      <div className="fa-full-content doc-reader-page">
          <Splitter className="doc-reader-layout">
            <Splitter.Panel defaultSize={232} min={200} max={340}>
              <aside className="doc-reader-sidebar" aria-label="文档目录">
                <div className="doc-reader-identity">
                  <h2 title={doc.name}>{doc.name}</h2>
                  <Tag color={doc.isPublic ? 'success' : 'default'}>{doc.isPublic ? '公开' : '私有'}</Tag>
                </div>
                <div className="doc-reader-section-label">章节目录</div>
                <FaFlexRestLayout>
                  <BaseTree
                    rootName="全部"
                    showOprBtn={false}
                    showTopBtn={false}
                    onSelect={onTreeSelect}
                    onGetTree={setChapterTree}
                    serviceName="章节"
                    serviceApi={{
                      ...docChapterApi,
                      allTree: () => docChapterApi.getTree({ query: { docId: id } })
                    }}
                    selectedKeys={docChapter ? [docChapter.id] : []}
                    draggable={false}
                    extraEffectArgs={[id]}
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
                          <header className="doc-reader-chapter-header"><h1>{docChapter.name}</h1></header>
                          {docChapterDetail && (
                            <>
                              <article
                                className="doc-reader-article line-numbers"
                                id={`fa-doc-main-${docChapterDetail.id}`}
                                dangerouslySetInnerHTML={{__html: docChapterDetail.content}}
                              />
                              <nav className="doc-reader-chapter-nav" aria-label="章节切换">
                                <DocFooterNav
                                  docId={doc.id}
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
    </DocLayout>
  )
}
