import { highlightCode } from '@features/fa-admin-pages/components/localPlugins';
import {useEffect, useMemo, useState} from 'react';
import {AlignLeftOutlined, BookOutlined} from '@ant-design/icons';
import {useParams, useSearchParams} from "react-router-dom";
import type {Dm} from "@features/fa-doc-pages/types";
import {docApi, docChapterApi, docChapterDetailApi} from "@features/fa-doc-pages/services";
import {Empty, FloatButton, Splitter, Tag} from "antd";
import {FaUtils, PageLoading, useApiLoading} from "@fa/ui";
import {FolderTree, useTreeData} from "@features/fa-admin-pages/components";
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
  const [params] = useSearchParams()
  const initialChapter = Number(params.get('chapter'))

  const [doc, setDoc] = useState<Dm.Doc>()
  const [docChapter, setDocChapter] = useState<Dm.DocChapter>();
  const [docChapterDetail, setDocChapterDetail] = useState<Dm.DocChapterDetail>();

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
    setDoc(undefined)
    setDocChapter(undefined)
    setDocChapterDetail(undefined)

    docApi.getMineById(Number(id)).then(res => {
      setDoc(res.data)

      const query = initialChapter ? { docId: res.data.id, id: initialChapter } : { docId: res.data.id, parentId: 0 }
      docChapterApi.page({ pageSize: 1, query, sorter: 'sort ASC' }).then(res1 => {
        if (res1.data && res1.data.rows && res1.data.rows[0]) {
          handleClickDocChapter(res1.data.rows[0])
        }
      })
    })
  }, [id, initialChapter])

  function onSelectChapter(chapterId?: number) {
    if (chapterId === undefined || chapterId === docChapter?.id) return;
    const data = chapterTree.list.find((item) => item.id === chapterId);
    if (data) {
      handleClickDocChapter(data);
    }
  }

  function handleClickDocChapter(chapter: Dm.DocChapter) {
    setDocChapter(chapter);
    // 查询章节详情
    docChapterDetailApi.getById(chapter.id).then(res => {
      FaUtils.scrollToTop(document.getElementById('fa-doc-div')!)
      setDocChapterDetail(res.data)
      // 代码高亮
      setTimeout(() => {
        void highlightCode();
      }, 100)
    })
  }

  if (loading) return <PageLoading />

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
                      </header>
                    )}
                    <div id="fa-doc-div" className="doc-reader-scroll">
                      <div className="doc-reader-paper">
                        {docChapter ? (
                          docChapterDetail && (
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
                                  chapterTree={chapterTree.nodes}
                                  parentChapterTree
                                  onClickItem={handleClickDocChapter}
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
    </DocLayout>
  )
}
