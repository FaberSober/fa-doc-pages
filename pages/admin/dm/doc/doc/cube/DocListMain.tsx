import { useContext } from 'react';
import { DeleteOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Avatar, Button, Form, Input, Space, Tooltip } from 'antd';
import { CompactSystemList, compactSystemColumns, TableActionButton, AuthDelBtn, BaseBizTable, BaseBoolSelector, BaseDrawer, BaseTableUtils, BizUserSelect, clearForm, type FaberTable, FaUtils, type SelectedUser, useDelete, ExportExcelButton, useTableQueryParams } from '@fa/ui';
import type { Fa } from '@fa/ui';
import { docApi as api, docUserApi, fileSaveApi } from '@/services';
import type {Dm} from '@/types';
import {MenuLayoutContext} from '@/layout';
import DocSearchModal from '../modal/DocSearchModal';
import DocModal from '../modal/DocModal';
import DocUserList from "./DocUserList";

const serviceName = '文档';
const biz = 'dm_doc';

export interface DocListMainProps {
  /**
   * 文档列表查询接口：
   * - `/admin/dm/doc/doc` 使用 `pageMine`（我的文档）
   * - `/admin/dm/doc/all` 使用 `page`（全部文档，权限由后端校验）
   */
  queryApi: (params: any) => Promise<Fa.Ret<Fa.Page<Dm.Doc>>>;
}

/**
 * DOC-文档表格查询（“我的文档”和“全部文档”共用，仅查询接口不同）
 */
export default function DocListMain({queryApi}: DocListMainProps) {
  const {addTab} = useContext(MenuLayoutContext)
  const [form] = Form.useForm();

  const {queryParams, setFormValues, handleTableChange, setSceneId, setConditionList, fetchPageList, loading, list, paginationProps} =
    useTableQueryParams<Dm.Doc>(queryApi, {}, serviceName)

  const [handleDelete] = useDelete<number>(api.remove, fetchPageList, serviceName)

  function handleOpenBookView(r: Pick<Dm.Doc, 'id' | 'name'>, chapterId?: number) {
    const url = `/admin/dm/doc/view/${r.id}${chapterId ? '?chapter=' + chapterId : ''}`
    addTab({
      key: url,
      path: url,
      name: `查看-${r.name}`,
      type: 'inner', // iframe, inner-内部网页
      closeable: true,
    })
  }

  function handleOpenBookEdit(r: Dm.Doc) {
    const url = `/admin/dm/doc/edit/${r.id}`
    addTab({
      key: url,
      path: url,
      name: `编辑-${r.name}`,
      type: 'inner', // iframe, inner-内部网页
      closeable: true,
    })
  }

  function handleBatchAddUsers(ids: number[], users: SelectedUser[], callback: any) {
    const userIds = users.map(i => i.id)
    docUserApi.batchAddUsers(userIds, ids).then(res => {
      FaUtils.showResponse(res, "批量添加用户")
      callback();
      fetchPageList()
    })
  }

  function handleBatchRemoveUsers(ids: number[], users: SelectedUser[], callback: any) {
    const userIds = users.map(i => i.id)
    docUserApi.batchRemoveUsers(userIds, ids).then(res => {
      FaUtils.showResponse(res, "批量删除用户")
      callback();
      fetchPageList()
    })
  }

  /** 生成表格字段List */
  function genColumns() {
    const {sorter} = queryParams;
    return [
      BaseTableUtils.genIdColumn('ID', 'id', 70, sorter),
      BaseTableUtils.genSimpleSorterColumn('文档名称', 'name', undefined, sorter),
      {
        ...BaseTableUtils.genSimpleSorterColumn('参与用户', 'userList', undefined, sorter),
        tcConditionHide: true,
        render: (_, r) => {
          return (
            r.userList.map((v, index) => (
              <Tooltip key={v.id} title={v.name} placement="top">
                <Avatar
                  size="small"
                  src={v.img ? <img src={fileSaveApi.genLocalGetFilePreview(v.img)} alt={v.name} /> : undefined}
                  gap={0}
                  style={{ backgroundColor: v.img ? 'transparent' : FaUtils.seqColor(index) }}
                >
                  {v.name.substring(0, 1)}
                </Avatar>
              </Tooltip>
            ))
          )
        },
      },
      {
        ...BaseTableUtils.genSimpleSorterColumn('分享码', 'shareCode', 100, sorter),
        render: (v, r) => r.isPublic ? <a target="_blank" href={`/open/dm/doc/view/${v}`} rel="noreferrer">{v}</a> : null,
      },
      BaseTableUtils.genSimpleSorterColumn('访问次数', 'viewNum', 100, sorter),
      BaseTableUtils.genSimpleSorterColumn('章节访问次数', 'viewChapterNum', 120, sorter),
      BaseTableUtils.genBoolSorterColumn('是否公开', 'isPublic', 100, sorter),
      ...BaseTableUtils.genCtrColumns(sorter),
      ...BaseTableUtils.genUpdateColumns(sorter),
      {
        title: '操作',
        dataIndex: 'menu',
        render: (_, r) => (
          <Space size={2}>
            <TableActionButton onClick={() => handleOpenBookView(r)}>查看</TableActionButton>
            <TableActionButton onClick={() => handleOpenBookEdit(r)}>编写</TableActionButton>
            <BaseDrawer
              title="文档用户列表"
              triggerDom={<TableActionButton>用户</TableActionButton>}
            >
              <DocUserList doc={r}/>
            </BaseDrawer>
            <DocModal editBtn title={`编辑${serviceName}信息`} record={r} fetchFinish={fetchPageList}/>
            <AuthDelBtn showIcon={false} handleDelete={() => handleDelete(r.id)}/>
          </Space>
        ),
        width: 200,
        fixed: 'right',
        tcRequired: true,
        tcType: 'menu',
      },
    ] as FaberTable.ColumnsProp<Dm.Doc>[];
  }

  return (
    <CompactSystemList
      title={serviceName + '管理'}
      query={
        <Form form={form} layout="inline" colon={false} className="fa-system-list-query" onFinish={setFormValues}>
          <Form.Item name="name" label="文档名称">
            <Input placeholder="请输入文档名称" allowClear/>
          </Form.Item>
          <Form.Item name="shareCode" label="分享码">
            <Input placeholder="请输入分享码" allowClear/>
          </Form.Item>
          <Form.Item name="isPublic" label="是否公开">
            <BaseBoolSelector placeholder="请选择是否公开" allowClear/>
          </Form.Item>

          <Space wrap>
            <Button type="primary" htmlType="submit" loading={loading} icon={<SearchOutlined/>}>查询</Button>
            <Button onClick={() => clearForm(form)}>重置</Button>
          </Space>
        </Form>
      }
    >
      <BaseBizTable
        scrollbarPosition="bottom"
        className="fa-system-list-table"
        columnConfigInToolbar
        topBtns={
          <Space wrap>
            <DocModal addBtn title={`新增${serviceName}信息`} fetchFinish={fetchPageList}/>
            <DocSearchModal onOpen={hit => handleOpenBookView({ id: hit.docId, name: hit.docName }, hit.chapterId)} />
            <ExportExcelButton exportApi={api.exportExcel} queryParams={queryParams} />
          </Space>
        }
        rowKey="id"
        biz={biz}
        columns={compactSystemColumns(genColumns(), ['viewNum', 'viewChapterNum'])}
        pagination={{ ...paginationProps, size: 'small' }}
        loading={loading}
        dataSource={list}
        onChange={handleTableChange}
        refreshList={() => fetchPageList()}
        batchDelete={(ids) => api.removeBatchByIds(ids)}
        onSceneChange={(v) => setSceneId(v)}
        onConditionChange={(cL) => setConditionList(cL)}
        onRow={r => ({ onDoubleClick: () => handleOpenBookEdit(r) })}
        renderCheckBtns={rowKeys => (
          <Space>
            <BizUserSelect onChange={(users, callback) => handleBatchAddUsers(rowKeys, users, callback)}>
              <Button icon={<PlusOutlined />}>批量添加用户</Button>
            </BizUserSelect>
            <BizUserSelect onChange={(users, callback) => handleBatchRemoveUsers(rowKeys, users, callback)}>
              <Button icon={<DeleteOutlined />}>批量删除用户</Button>
            </BizUserSelect>
          </Space>
        )}
      />
    </CompactSystemList>
  );
}
