import { highlightCode } from '@features/fa-admin-pages/components/localPlugins';
import { BaseTiptap, type BaseTiptapHeading, type BaseTiptapRef, DragModal, PageLoading, useApiLoading } from "@fa/ui";
import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOutlined, CheckCircleOutlined, CloudSyncOutlined, ExclamationCircleOutlined, EyeOutlined, HistoryOutlined, SaveOutlined } from '@ant-design/icons';
import { useParams } from "react-router-dom";
import { Button, Drawer, Empty, Space, Spin, Splitter, message } from "antd";
import { FolderTree, useTreeData } from "@features/fa-admin-pages/components";
import { FaRichHtmlImgPreview } from '@/components';
import type { Dm } from "@/types";
import { docApi, docChapterApi, docChapterDetailApi } from "@/services";
import { DocLayout } from "@features/fa-doc-pages/layout";
import { isNil } from "lodash";
import DocChapterModal from "./modal/DocChapterModal";
import DocChapterHisList from "./cube/DocChapterHisList";
import '@features/fa-doc-pages/components/style/reader.scss';
import './editor.scss';


/**
 * 文档编辑
 * @author xu.pengfei
 * @date 2023/6/30 17:06
 */
export default function DocEditorPage() {
  const {id} = useParams()
  const ref = useRef<BaseTiptapRef>(null)

  const hasChangeRef = useRef(false) // 是否有内容更新，关闭浏览器之前做提醒判断
  const saveBaselineRef = useRef<Dm.DocChapterDetail|undefined>(undefined) // 当前章节的保存基线

  const [doc, setDoc] = useState<Dm.Doc>()
  const [hisOpen, setHisOpen] = useState(false) // 历史版本Drawer open state
  const [previewOpen, setPreviewOpen] = useState(false) // 预览弹窗 open state
  const [previewHtml, setPreviewHtml] = useState('')
  const [docChapter, setDocChapter] = useState<Dm.DocChapter>();
  const [docChapterDetail, setDocChapterDetail] = useState<Dm.DocChapterDetail>();
  const [saveState, setSaveState] = useState<'saved' | 'dirty' | 'saving'>('saved');
  const [headings, setHeadings] = useState<BaseTiptapHeading[]>([]);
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

  function handleContentChange(v: string) {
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

  useEffect(() => {
    if (!previewOpen) return;
    const timer = window.setTimeout(() => {
      void highlightCode();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [previewOpen, previewHtml]);

  function handlePreview() {
    if (!docChapterDetail) return;
    const html = ref.current?.getContent() ?? docChapterDetail.content ?? '';
    setPreviewHtml(html);
    setPreviewOpen(true);
  }

  function handleRestore(his:Dm.DocChapterHisDetail) {
    ref.current?.setContent(his.content)
    setHisOpen(false)
    void handleSave()
  }

  if (loading) return <PageLoading />
  if (doc === undefined) return <Empty description="文档不存在或无访问权限"/>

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
                    disabled={!docChapterDetail}
                    onClick={handlePreview}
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
                  {docChapterDetail && !fetching && (
                    <BaseTiptap
                      ref={ref}
                      value={docChapterDetail.content}
                      onChange={handleContentChange}
                      onSave={() => void handleSave(true)}
                      onHeadingsChange={(list, activeIdx) => {
                        setHeadings(list);
                        setActiveHeadingIndex(activeIdx);
                      }}
                    />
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
                            onClick={() => {
                              ref.current?.scrollToHeading(item.index);
                              setActiveHeadingIndex(item.index);
                            }}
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

        <DragModal
          title={docChapter ? `预览 - ${docChapter.name}` : '内容预览'}
          open={previewOpen}
          onCancel={() => setPreviewOpen(false)}
          footer={null}
          width={920}
          destroyOnHidden
        >
          <div className="doc-editor-preview-body">
            <article
              id="fa-doc-editor-preview"
              className="doc-reader-article line-numbers"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
            <FaRichHtmlImgPreview domId="fa-doc-editor-preview" />
          </div>
        </DragModal>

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
