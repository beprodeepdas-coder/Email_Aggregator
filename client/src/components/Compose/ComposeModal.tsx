import { useState }                       from 'react';
import { Modal, Form, Input, Upload, Button, message } from 'antd';
import { UploadOutlined }                 from '@ant-design/icons';
import { useDispatch, useSelector }       from 'react-redux';
import { closeCompose, sendEmail }        from '../../store/composeSlice';
import type { RootState, AppDispatch }    from '../../store';
import RichTextEditor                     from './RichTextEditor';
import type { UploadFile }                from 'antd/es/upload/interface';

export default function ComposeModal() {
  const dispatch   = useDispatch<AppDispatch>();
  const { isOpen, sending, error } = useSelector((s: RootState) => s.compose);
  const { profiles }               = useSelector((s: RootState) => s.profiles);

  const [form]      = Form.useForm();
  const [bodyHtml, setBodyHtml]   = useState('');
  const [fileList, setFileList]   = useState<UploadFile[]>([]);

  // Use first active profile by default
  const defaultProfileId = profiles[0]?._id ?? '';

  const handleSend = async () => {
    try {
      const values = await form.validateFields();
      const files  = fileList
        .map(f => f.originFileObj)
        .filter(Boolean) as File[];

      await dispatch(sendEmail({
        profileId: values.profileId || defaultProfileId,
        to:        values.to,
        cc:        values.cc,
        bcc:       values.bcc,
        subject:   values.subject,
        bodyHtml,
        files,
      })).unwrap();

      message.success('Email sent!');
      form.resetFields();
      setBodyHtml('');
      setFileList([]);
    } catch (err: any) {
      message.error(err.message || 'Failed to send');
    }
  };

  return (
    <Modal
      title="New Message"
      open={isOpen}
      onCancel={() => dispatch(closeCompose())}
      width={640}
      footer={[
        <Button key="cancel" onClick={() => dispatch(closeCompose())}>
          Cancel
        </Button>,
        <Button key="send" type="primary" loading={sending} onClick={handleSend}>
          Send
        </Button>,
      ]}
    >
      {error && (
        <div style={{ color: 'red', marginBottom: 12, fontSize: 13 }}>{error}</div>
      )}

      <Form form={form} layout="vertical" requiredMark={false}>

        {profiles.length > 1 && (
          <Form.Item name="profileId" label="From" initialValue={defaultProfileId}>
            <Input placeholder="Profile ID" />
          </Form.Item>
        )}

        <Form.Item
          name="to"
          label="To"
          rules={[{ required: true, message: 'Recipient is required' }]}
        >
          <Input placeholder="recipient@example.com" />
        </Form.Item>

        <Form.Item name="cc" label="CC">
          <Input placeholder="cc@example.com" />
        </Form.Item>

        <Form.Item name="bcc" label="BCC">
          <Input placeholder="bcc@example.com" />
        </Form.Item>

        <Form.Item
          name="subject"
          label="Subject"
          rules={[{ required: true, message: 'Subject is required' }]}
        >
          <Input placeholder="Subject" />
        </Form.Item>

        <Form.Item label="Body" required>
          <RichTextEditor value={bodyHtml} onChange={setBodyHtml} />
        </Form.Item>

        <Form.Item label="Attachments">
          <Upload
            fileList={fileList}
            beforeUpload={() => false}          // prevent auto upload
            onChange={({ fileList }) => setFileList(fileList)}
            multiple
          >
            <Button icon={<UploadOutlined />}>Attach Files</Button>
          </Upload>
          <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
            Max 25MB per file. Executables not allowed.
          </div>
        </Form.Item>

      </Form>
    </Modal>
  );
}