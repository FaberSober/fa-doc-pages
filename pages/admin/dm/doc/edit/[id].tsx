import { BaseTinyMCE, FaFlexRestLayout, PageLoading, ThemeLayoutContext, useApiLoading } from "@fa/ui";
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BookOutlined } from '@ant-design/icons';
import { useParams } from "react-router-dom";
import { Drawer, Empty, Space, Spin, Splitter, theme } from "antd";
import { FolderTree, useTreeData } from "@features/fa-admin-pages/components";
import type { Dm } from "@/types";
import { docApi, docChapterApi, docChapterDetailApi } from "@/services";
import { DocLayout } from "@features/fa-doc-pages/layout";
import { isNil } from "lodash";
import DocChapterModal from "./modal/DocChapterModal";
import DocChapterHisList from "./cube/DocChapterHisList";
import './editor.scss';


/**
 * 文档编辑
 * @author xu.pengfei
 * @date 2023/6/30 17:06
 */
export default function DocEditorPage() {
  const {id} = useParams()
  const {token} = theme.useToken()
  const {themeDark} = useContext(ThemeLayoutContext)
  const ref = useRef<any>()

  const hasChangeRef = useRef(false) // 是否有内容更新，关闭浏览器之前做提醒判断
  const saveBaselineRef = useRef<Dm.DocChapterDetail|undefined>(undefined) // 当前章节的保存基线

  const [doc, setDoc] = useState<Dm.Doc>()
  const [hisOpen, setHisOpen] = useState(false) // 历史版本Drawer open state
  const [docChapter, setDocChapter] = useState<Dm.DocChapter>();
  const [docChapterDetail, setDocChapterDetail] = useState<Dm.DocChapterDetail>();
  const [editor, setEditor] = useState<{ parentId: number } | { record: Dm.DocChapter }>();
  const editingChapter = editor && 'record' in editor ? editor.record : undefined;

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
  const fetching = useApiLoading(docChapterDetailApi.getUrl('getOrCreateById'))

  useEffect(() => {
    docApi.getMineById(Number(id)).then(res => {
      setDoc(res.data)
      setDocChapter(undefined)
      setDocChapterDetail(undefined)
      saveBaselineRef.current = undefined
      hasChangeRef.current = false
    })
  }, [id])

  useEffect(() => {
    if (!chapterTree.loading && docChapter && !chapterTree.list.some((item) => item.id === docChapter.id)) {
      setDocChapter(undefined);
      setDocChapterDetail(undefined);
      saveBaselineRef.current = undefined;
      hasChangeRef.current = false;
    }
  }, [chapterTree.loading, chapterTree.list, docChapter]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasChangeRef.current) return undefined;
      e.preventDefault(); // For Safari
      e.returnValue = 'Sure?';
      return 'Sure?';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [])

  async function onSelectChapter(chapterId?: number) {
    if (chapterId === undefined || chapterId === docChapter?.id) return;

    const data = chapterTree.list.find((item) => item.id === chapterId);
    if (!data) return;

    // 切换章节之前，先等待当前章节内容保存完成
    await handleSave();
    setHtml('')

    setDocChapter(data);
    // 查询章节详情
    const res = await docChapterDetailApi.getOrCreateById(data.id)
    const detail = { ...res.data }
    setDocChapterDetail(detail)
    saveBaselineRef.current = { ...detail }
    setHtml(res.data.content)
  }

  function onAfterDelItem(removedId: number) {
    if (removedId !== docChapter?.id) return;
    setDocChapter(undefined);
    setDocChapterDetail(undefined);
    saveBaselineRef.current = undefined;
    hasChangeRef.current = false;
  }

  function onChapterSaved() {
    setEditor(undefined);
    void chapterTree.reload();
  }

  function setHtml(html: string) {
    ref.current?.setContent(html)
  }

  function handleContentChange(v: any) {
    hasChangeRef.current = true
    if (docChapterDetail) {
      docChapterDetail.content = v
    }
  }

  function handleSave() {
    const baseline = saveBaselineRef.current
    if (baseline === undefined) return Promise.resolve();
    if (isNil(ref.current)) return Promise.resolve();

    const content = ref.current.getContent();
    if (content === baseline.content) {
      return Promise.resolve();
    }

    return docChapterDetailApi.update(baseline.id, {content}).then(_res => {
      // 保存成功后更新基线，避免下次切换章节重复提交
      baseline.content = content
      hasChangeRef.current = false
    }).catch(() => {
      // 保存失败时保留未保存状态，请求层已弹出错误反馈
      hasChangeRef.current = true
    });
  }

  function handleRestore(his:Dm.DocChapterHisDetail) {
    ref.current?.setContent(his.content)
    setHisOpen(false)
    void handleSave()
  }

  if (loading) return <PageLoading />
  if (doc === undefined) return <Empty description="文档不存在或无访问权限"/>

  const rootStyles = typeof window !== 'undefined' ? getComputedStyle(document.documentElement) : undefined;
  const editorBg = rootStyles?.getPropertyValue('--fa-bg-color').trim() || (themeDark ? '#141414' : '#ffffff');
  const editorText = rootStyles?.getPropertyValue('--fa-text-color').trim() || (themeDark ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.88)');
  const editorBorder = rootStyles?.getPropertyValue('--fa-border-color').trim() || token.colorBorderSecondary;
  const editorFillAlter = rootStyles?.getPropertyValue('--fa-bg-grey').trim() || token.colorFillAlter;

  const content_style = `
    html { background: ${editorBg}; }
    body {
      box-sizing: border-box;
      width: 100%;
      min-height: 100%;
      margin: 0;
      padding: 12px 16px;
      color: ${editorText};
      background: ${editorBg};
      border: 0;
      border-radius: 0;
      font-family: "Microsoft YaHei", "Helvetica Neue", "PingFang SC", sans-serif;
      font-size: 14px;
      line-height: 1.75;
    }
    img, video { max-width: 100%; height: auto; }
    .mce-content-body table {
      max-width: 100%;
      margin: 16px 0;
      border-collapse: collapse;
      border-spacing: 0;
    }
    .mce-content-body table th, .mce-content-body table td {
      padding: 6px 10px;
      border: 1px solid ${editorBorder};
      vertical-align: top;
      line-height: 1.6;
    }
    .mce-content-body table th, .mce-content-body table thead td {
      background: ${editorFillAlter};
      font-weight: 600;
      text-align: left;
    }
    .mce-content-body table th p, .mce-content-body table td p { margin: 0; }
    .mce-content-body table th p + p, .mce-content-body table td p + p { margin-top: 4px; }
    @media (max-width: 600px) { body { padding: 16px; } }
  `;

  return (
    <DocLayout doc={doc}>
      <div className="doc-editor-page" aria-busy={fetching}>
        <Splitter className="doc-editor-layout">
          {/* 左侧面板 */}
          <Splitter.Panel defaultSize={268} min={240} max="50%" collapsible style={{ overflow: 'hidden' }}>
            <aside className="doc-editor-sidebar" aria-label="文档目录">
              <FolderTree
                title={
                  <Space size={6}>
                    <BookOutlined style={{ color: 'var(--primary-color, #1677ff)' }} />
                    文档目录
                  </Space>
                }
                tree={chapterTree}
                value={docChapter?.id}
                onChange={onSelectChapter}
                itemLabel="章节"
                showTreeControls
                onCreate={(parentId) => setEditor({ parentId: Number(parentId) })}
                onEdit={(record) => setEditor({ record })}
                onRemoved={onAfterDelItem}
              />
            </aside>
          </Splitter.Panel>

          {/* 右侧编辑面板 */}
          <Splitter.Panel style={{ overflow: 'hidden' }}>
            <main className="doc-editor-workspace">
              <section className="doc-editor-body" aria-label="章节编辑区">
            {docChapterDetail && (
              <FaFlexRestLayout>
                {docChapterDetail && !fetching && (
                  <BaseTinyMCE
                    ref={ref}
                    style={{width: '100%', height: '100%'}}
                    value={docChapterDetail.content} // 第一次加载组件成功后的初始化值
                    onChange={handleContentChange}
                    onSave={handleSave}
                    editorInit={{
                      toolbar: 'save faHis | blocks fontfamily fontsize | bold italic underline forecolor | alignleft aligncenter alignright alignjustify | bullist numlist blockquote lineheight | link image media table | anchor charmap emoticons codesample code fullscreen insertdatetime help',
                      toolbar_mode: 'sliding',
                      resize: false,
                      content_style,
                      setup: (editor: any) => {
                        // console.log('setup', editor)
                        /* 历史版本 */
                        editor.ui.registry.addButton('faHis', {
                          text: '历史版本',
                          tooltip: '查看和恢复历史版本',
                          onAction: () => {
                            setHisOpen(true)
                          }
                        });
                      },
                      // video_template_callback: (data:any) =>
                      //   `<video width="${data.width}" height="${data.height}"${data.poster ? ` poster="${data.poster}"` : ''} controls="controls">\n` +
                      //   `<source src="${data.source}"${data.sourcemime ? ` type="${data.sourcemime}"` : ''} />\n` +
                      //   (data.altsource ? `<source src="${data.altsource}"${data.altsourcemime ? ` type="${data.altsourcemime}"` : ''} />\n` : '') +
                      //   '</video>'
                    }}
                  />
                )}
              </FaFlexRestLayout>
            )}

            {isNil(docChapterDetail) && (
              <div className="doc-editor-empty">
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="请选择左侧章节开始编辑" />
              </div>
            )}
              </section>
            </main>
          </Splitter.Panel>
        </Splitter>

        {fetching && <output className="doc-editor-loading" aria-label="正在加载章节"><Spin size="large"/></output>}

        {/* Doc His */}
        <Drawer open={hisOpen} onClose={() => setHisOpen(false)} size={900} title="查看历史版本">
          {docChapter && hisOpen && <DocChapterHisList chapterId={docChapter.id} onRestoreTo={handleRestore} />}
        </Drawer>

        <DocChapterModal
          title={editingChapter ? '编辑章节' : '新增章节'}
          open={Boolean(editor)}
          parentId={editor && 'parentId' in editor ? editor.parentId : undefined}
          record={editingChapter}
          onCancel={() => setEditor(undefined)}
          fetchFinish={onChapterSaved}
          destroyOnHidden
        />
      </div>
    </DocLayout>
  )
}
