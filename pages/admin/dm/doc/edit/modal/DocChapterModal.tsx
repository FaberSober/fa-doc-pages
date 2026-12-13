import { cloneElement, type MouseEvent, useContext, useEffect, useState } from 'react';
import { FileTextOutlined } from '@ant-design/icons';
import { get } from 'lodash';
import { Form, Input, Typography } from 'antd';
import { DragModal, type DragModalProps, FaUtils, useApiLoading } from '@fa/ui';
import { docChapterApi as api } from '@/services';
import type { Dm } from '@/types';
import {DocChapterCascade} from "@features/fa-doc-pages/components";
import {DocLayoutContext} from "@features/fa-doc-pages/layout/doc/DocLayout";
import './DocChapterModal.scss';


const serviceName = '章节';

interface IProps extends DragModalProps {
  parentId?: number;
  title?: string;
  record?: Dm.DocChapter;
  fetchFinish?: (r?: any) => void;
}

/**
 * Tree数据新增、编辑弹框
 */
export default function DocChapterModal({ children, parentId, title, record, open: propOpen, onCancel, fetchFinish, ...props }: IProps) {
  const [form] = Form.useForm();

  const {doc} = useContext(DocLayoutContext)
  const [open, setOpen] = useState(false);
  const modalOpen = propOpen ?? open;

  /** 新增Item */
  function invokeInsertTask(params: any) {
    api.save(params).then((res) => {
      FaUtils.showResponse(res, `新增${serviceName}`);
      setOpen(false);
      // 保存成功后刷新章节树
      if (fetchFinish) fetchFinish(params);
      else if (onCancel) onCancel(params as any);
    });
  }

  /** 更新Item */
  function invokeUpdateTask(params: any) {
    api.update(params.id, params).then((res) => {
      FaUtils.showResponse(res, `更新${serviceName}`);
      setOpen(false);
      // 保存成功后刷新章节树
      if (fetchFinish) fetchFinish(params);
      else if (onCancel) onCancel(params as any);
    });
  }

  /** 提交表单 */
  function onFinish(fieldsValue: any) {
    const values = {
      ...fieldsValue,
    };
    if (record) {
      invokeUpdateTask({ ...record, ...values });
    } else {
      invokeInsertTask({ ...values, docId: doc.id });
    }
  }

  function getInitialValues() {
    return {
      name: get(record, 'name'),
      parentId: get(record, 'parentId', parentId || 0),
    };
  }

  function showModal() {
    setOpen(true);
    form.setFieldsValue(getInitialValues());
  }

  useEffect(() => {
    if (modalOpen) {
      form.setFieldsValue(getInitialValues());
    }
  }, [modalOpen, record, parentId]);

  const loading = useApiLoading([api.getUrl('save'), api.getUrl('update')]);
  return (
    <span>
      {children && cloneElement(children, {
        onClick: (event: MouseEvent) => {
          children.props.onClick?.(event);
          if (!event.isPropagationStopped()) showModal();
        },
      })}
      <DragModal
        title={<span className="doc-chapter-modal-title"><FileTextOutlined aria-hidden />{title || (record ? '编辑章节' : '新增章节')}</span>}
        onOk={() => form.submit()}
        confirmLoading={loading}
        width={520}
        okText={record ? '保存修改' : '创建章节'}
        {...props}
        open={modalOpen}
        onCancel={(e) => {
          setOpen(false);
          onCancel?.(e);
        }}
        rootClassName={`doc-chapter-modal ${props.rootClassName || ''}`}
      >
        <Form form={form} layout="vertical" onFinish={onFinish}>
          <Typography.Paragraph type="secondary" className="doc-chapter-modal-description">
            {record ? '调整章节名称或所在目录。' : '为文档添加章节，并选择它在目录中的位置。'}
          </Typography.Paragraph>
          <Form.Item name="parentId" label="上级章节" rules={[{ required: true, message: '请选择上级章节' }]}>
            <DocChapterCascade showRoot placeholder="选择上级章节，根节点表示顶级章节" />
          </Form.Item>
          <Form.Item name="name" label="章节名称" rules={[{ required: true, message: '请输入章节名称' }]}>
            <Input placeholder="例如：快速开始" allowClear autoFocus />
          </Form.Item>
        </Form>
      </DragModal>
    </span>
  );
}
