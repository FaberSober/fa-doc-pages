import { BaseTinyMCE, FaFlexRestLayout, PageLoading, ThemeLayoutContext, useApiLoading } from "@fa/ui";
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BookOutlined, CheckCircleOutlined, CloudSyncOutlined, ExclamationCircleOutlined, EyeOutlined, HistoryOutlined, SaveOutlined } from '@ant-design/icons';
import { useParams } from "react-router-dom";
import { Button, Drawer, Empty, Space, Spin, Splitter, message, theme } from "antd";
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
  const tinymceEditorRef = useRef<any>(null)

  const hasChangeRef = useRef(false) // 是否有内容更新，关闭浏览器之前做提醒判断
  const isHydratingRef = useRef(false) // 正在向编辑器回填章节初始内容
  const saveBaselineRef = useRef<Dm.DocChapterDetail|undefined>(undefined) // 当前章节的保存基线

  const [doc, setDoc] = useState<Dm.Doc>()
  const [hisOpen, setHisOpen] = useState(false) // 历史版本Drawer open state
  const [docChapter, setDocChapter] = useState<Dm.DocChapter>();
  const [docChapterDetail, setDocChapterDetail] = useState<Dm.DocChapterDetail>();
  const [saveState, setSaveState] = useState<'saved' | 'dirty' | 'saving'>('saved');
  const [headings, setHeadings] = useState<{ index: number; level: number; text: string }[]>([]);
  const [activeHeadingIndex, setActiveHeadingIndex] = useState(0);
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
      setSaveState('saved')
      setHeadings([])
      setActiveHeadingIndex(0)
    })
  }, [id])

  useEffect(() => {
    if (!chapterTree.loading && docChapter && !chapterTree.list.some((item) => item.id === docChapter.id)) {
      setDocChapter(undefined);
      setDocChapterDetail(undefined);
      saveBaselineRef.current = undefined;
      hasChangeRef.current = false;
      setSaveState('saved');
      setHeadings([]);
      setActiveHeadingIndex(0);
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
    isHydratingRef.current = true
    setHtml('')

    setDocChapter(data);
    // 查询章节详情
    const res = await docChapterDetailApi.getOrCreateById(data.id)
    const detail = { ...res.data }
    setDocChapterDetail(detail)
    saveBaselineRef.current = { ...detail }
    hasChangeRef.current = false
    setSaveState('saved')
    setHeadings([])
    setActiveHeadingIndex(0)
    setHtml(res.data.content)
    requestAnimationFrame(() => {
      if (tinymceEditorRef.current && saveBaselineRef.current && !hasChangeRef.current) {
        saveBaselineRef.current.content = tinymceEditorRef.current.getContent();
      }
      isHydratingRef.current = false;
    });
  }

  function onAfterDelItem(removedId: number) {
    if (removedId !== docChapter?.id) return;
    setDocChapter(undefined);
    setDocChapterDetail(undefined);
    saveBaselineRef.current = undefined;
    hasChangeRef.current = false;
    setSaveState('saved');
    setHeadings([]);
    setActiveHeadingIndex(0);
  }

  function onChapterSaved() {
    setEditor(undefined);
    void chapterTree.reload();
  }

  function setHtml(html: string) {
    ref.current?.setContent(html)
  }

  function syncOutline(editorInstance = tinymceEditorRef.current) {
    const body = editorInstance?.getBody?.();
    if (!body) return;
    const nodes = Array.from(body.querySelectorAll('h1, h2, h3, h4')) as HTMLElement[];
    const list: { index: number; level: number; text: string }[] = [];
    const matchedNodes: HTMLElement[] = [];
    for (const el of nodes) {
      const text = (el.textContent || '').trim();
      if (!text) continue;
      const level = Number(el.tagName.slice(1)) || 2;
      list.push({ index: list.length, level, text });
      matchedNodes.push(el);
    }
    setHeadings((prev) => {
      if (
        prev.length === list.length &&
        prev.every((item, idx) => item.level === list[idx].level && item.text === list[idx].text)
      ) {
        return prev;
      }
      return list;
    });

    const selectedNode = editorInstance?.selection?.getNode?.();
    if (selectedNode && matchedNodes.length > 0) {
      let currentIdx = -1;
      for (let i = 0; i < matchedNodes.length; i++) {
        const headingEl = matchedNodes[i];
        if (
          headingEl === selectedNode ||
          headingEl.contains(selectedNode) ||
          (headingEl.compareDocumentPosition(selectedNode) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
        ) {
          currentIdx = i;
        }
      }
      if (currentIdx >= 0) {
        setActiveHeadingIndex(currentIdx);
      }
    }
  }

  function scrollToHeading(index: number) {
    const body = tinymceEditorRef.current?.getBody?.();
    if (!body) return;
    const nodes = (Array.from(body.querySelectorAll('h1, h2, h3, h4')) as HTMLElement[]).filter(
      (el) => (el.textContent || '').trim().length > 0,
    );
    const target = nodes[index];
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActiveHeadingIndex(index);
  }

  function handleContentChange(v: any) {
    if (isHydratingRef.current) return;
    const isDirty = v !== (saveBaselineRef.current?.content ?? '');
    hasChangeRef.current = isDirty;
    setSaveState(isDirty ? 'dirty' : 'saved');
    if (docChapterDetail) {
      docChapterDetail.content = v;
    }
  }

  function handleSave(showFeedback = false) {
    const baseline = saveBaselineRef.current
    if (baseline === undefined) return Promise.resolve();
    if (isNil(ref.current)) return Promise.resolve();

    const content = ref.current.getContent();
    if (content === baseline.content) {
      setSaveState('saved');
      if (showFeedback) {
        message.info('当前内容已是最新');
      }
      return Promise.resolve();
    }

    setSaveState('saving');
    return docChapterDetailApi.update(baseline.id, {content}).then(_res => {
      // 保存成功后更新基线，避免下次切换章节重复提交
      baseline.content = content
      hasChangeRef.current = false
      setSaveState('saved')
      if (showFeedback) {
        message.success('保存成功');
      }
    }).catch(() => {
      // 保存失败时保留未保存状态，请求层已弹出错误反馈
      hasChangeRef.current = true
      setSaveState('dirty')
    });
  }

  async function handlePreview() {
    await handleSave();
    if (doc?.id) {
      window.open(`/admin/dm/doc/view/${doc.id}`, '_blank');
    }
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
  const editorSubText = rootStyles?.getPropertyValue('--fa-subtitle-color').trim() || (themeDark ? 'rgba(255, 255, 255, 0.55)' : 'rgba(0, 0, 0, 0.55)');
  const editorBorder = rootStyles?.getPropertyValue('--fa-border-color').trim() || token.colorBorderSecondary;
  const editorFillAlter = rootStyles?.getPropertyValue('--fa-bg-grey').trim() || token.colorFillAlter;
  const editorPrimary = rootStyles?.getPropertyValue('--primary-color').trim() || token.colorPrimary || '#1677ff';
  const quoteBg = themeDark ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.025)';
  const codeBg = themeDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)';

  const content_style = `
    html { background: ${editorBg}; }
    body {
      box-sizing: border-box;
      width: 100%;
      max-width: 820px;
      min-height: 100%;
      margin: 0 auto;
      padding: 24px 32px;
      color: ${editorText};
      background: ${editorBg};
      border: 0;
      border-radius: 0;
      font-family: "Microsoft YaHei", "Helvetica Neue", "PingFang SC", sans-serif;
      font-size: 14px;
      line-height: 1.8;
    }
    .mce-content-body > :first-child { margin-top: 0; }
    h1, h2, h3, h4, h5, h6 {
      margin: 1.5em 0 0.6em;
      font-weight: 600;
      line-height: 1.4;
      color: ${editorText};
    }
    h1 { font-size: 24px; }
    h2 { font-size: 20px; }
    h3 { font-size: 16px; }
    h4 { font-size: 14px; }
    p, ul, ol { margin: 0 0 0.9em; }
    ul, ol { padding-left: 1.6em; }
    li + li { margin-top: 0.35em; }
    a { color: ${editorPrimary}; text-decoration: underline; text-underline-offset: 4px; }
    blockquote {
      margin: 14px 0;
      padding: 10px 16px;
      color: ${editorSubText};
      background: ${quoteBg};
      border-left: 3px solid ${editorPrimary};
      border-radius: 0 6px 6px 0;
    }
    blockquote > :last-child { margin-bottom: 0; }
    :not(pre) > code {
      padding: 2px 6px;
      margin: 0 2px;
      font-size: 0.9em;
      font-family: Consolas, "Courier New", monospace;
      background: ${codeBg};
      border: 1px solid ${editorBorder};
      border-radius: 4px;
    }
    pre {
      box-sizing: border-box;
      max-width: 100%;
      margin: 14px 0;
      padding: 14px 16px;
      overflow-x: auto;
      font-size: 13px;
      line-height: 1.65;
      font-family: Consolas, "Courier New", monospace;
      background: ${quoteBg};
      border: 1px solid ${editorBorder};
      border-radius: 6px;
    }
    img, video { max-width: 100%; height: auto; border-radius: 6px; }
    .mce-content-body table {
      width: 100%;
      max-width: 100%;
      margin: 16px 0;
      border-collapse: collapse;
      border-spacing: 0;
    }
    .mce-content-body table th, .mce-content-body table td {
      padding: 8px 12px;
      border: 1px solid ${editorBorder};
      vertical-align: top;
      line-height: 1.6;
    }
    .mce-content-body table th, .mce-content-body table thead td {
      background: ${editorFillAlter};
      color: ${editorSubText};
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
              <header className="doc-editor-header">
                <div className="doc-editor-header-left">
                  <span className="doc-editor-crumb-doc" title={doc.name}>{doc.name}</span>
                  {docChapter && (
                    <>
                      <span className="doc-editor-crumb-sep">/</span>
                      <span className="doc-editor-crumb-chapter" title={docChapter.name}>{docChapter.name}</span>
                    </>
                  )}
                  {docChapterDetail && (
                    <span className={`doc-editor-save-badge is-${saveState}`}>
                      {saveState === 'saving' && <CloudSyncOutlined spin />}
                      {saveState === 'dirty' && <ExclamationCircleOutlined />}
                      {saveState === 'saved' && <CheckCircleOutlined />}
                      <span>{saveState === 'saving' ? '保存中...' : saveState === 'dirty' ? '未保存' : '已保存'}</span>
                    </span>
                  )}
                </div>

                <div className="doc-editor-header-actions">
                  <Button
                    size="small"
                    icon={<HistoryOutlined />}
                    disabled={!docChapter}
                    onClick={() => setHisOpen(true)}
                  >
                    历史版本
                  </Button>
                  <Button
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => void handlePreview()}
                  >
                    预览
                  </Button>
                  <Button
                    type="primary"
                    size="small"
                    icon={<SaveOutlined />}
                    disabled={!docChapterDetail}
                    loading={saveState === 'saving'}
                    onClick={() => void handleSave(true)}
                  >
                    保存
                  </Button>
                </div>
              </header>

              <div className="doc-editor-stage">
                <section className="doc-editor-body" aria-label="章节编辑区">
                  {docChapterDetail && (
                    <FaFlexRestLayout>
                      {docChapterDetail && !fetching && (
                        <BaseTinyMCE
                          ref={ref}
                          style={{width: '100%', height: '100%'}}
                          value={docChapterDetail.content} // 第一次加载组件成功后的初始化值
                          onChange={handleContentChange}
                          onSave={() => void handleSave(true)}
                          editorInit={{
                            toolbar: 'undo redo | blocks fontfamily fontsize | bold italic underline strikethrough forecolor | alignleft aligncenter alignright | bullist numlist blockquote | link image media table | codesample code fullscreen help',
                            toolbar_mode: 'sliding',
                            resize: false,
                            content_style,
                            setup: (editor: any) => {
                              tinymceEditorRef.current = editor;
                              editor.on('init', () => {
                                if (saveBaselineRef.current && !hasChangeRef.current) {
                                  saveBaselineRef.current.content = editor.getContent();
                                }
                                isHydratingRef.current = false;
                                setSaveState('saved');
                                syncOutline(editor);
                              });
                              editor.on('SetContent Change KeyUp Undo Redo NodeChange', () => {
                                syncOutline(editor);
                              });
                              editor.on('remove', () => {
                                if (tinymceEditorRef.current === editor) {
                                  tinymceEditorRef.current = null;
                                }
                              });
                            },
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

                {docChapterDetail && (
                  <aside className="doc-editor-outline" aria-label="本页目录">
                    <div className="doc-editor-outline-title">本页目录</div>
                    {headings.length > 0 ? (
                      <nav className="doc-editor-outline-nav">
                        {headings.map((item) => (
                          <button
                            key={`${item.index}-${item.text}`}
                            type="button"
                            className={`doc-editor-outline-item is-level-${item.level}${activeHeadingIndex === item.index ? ' is-active' : ''}`}
                            title={item.text}
                            onClick={() => scrollToHeading(item.index)}
                          >
                            {item.text}
                          </button>
                        ))}
                      </nav>
                    ) : (
                      <div className="doc-editor-outline-empty">本章暂无标题</div>
                    )}
                  </aside>
                )}
              </div>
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
