import { useState, useEffect } from "react";
import { Modal, Form, Input, Select, Upload, Button, message, Alert } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import { useSelector } from "react-redux";
import { closeCompose, sendEmail } from "../../store/composeSlice";
import type { RootState, AppDispatch } from "../../store";
import { useDispatch } from "react-redux";
import RichTextEditor from "./RichTextEditor";
import type { UploadFile } from "antd/es/upload/interface";

export default function ComposeModal() {
  const dispatch = useDispatch<AppDispatch>();
  const { isOpen, sending, error, replyContext, idempotencyKey } = useSelector((s: RootState) => s.compose);
  const { profiles } = useSelector((s: RootState) => s.profiles);

  const [form] = Form.useForm();
  const [bodyHtml, setBodyHtml] = useState("");
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const activeProfiles = profiles.filter((p: any) => p.status === "active");
  const defaultProfileId = activeProfiles[0]?.id ?? "";

  // When reply context changes, pre-fill the form
  useEffect(() => {
    if (!isOpen) return;

    if (replyContext) {
      form.setFieldsValue({
        profileId: replyContext.profileId,
        to: replyContext.to,
        subject: replyContext.subject,
        cc: "",
        bcc: "",
      });
      setBodyHtml("");
    } else {
      form.setFieldsValue({
        profileId: defaultProfileId,
        to: "",
        subject: "",
        cc: "",
        bcc: "",
      });
      setBodyHtml("");
    }
  }, [isOpen, replyContext]);

  const handleSend = async () => {
    try {
      const values = await form.validateFields();
      const files = fileList.map((f) => f.originFileObj).filter(Boolean) as File[];

      await dispatch(
        sendEmail({
          profileId: values.profileId || defaultProfileId,
          to: values.to,
          cc: values.cc || undefined,
          bcc: values.bcc || undefined,
          subject: values.subject,
          bodyHtml,
          files,
          // Reply context
          inReplyTo: replyContext?.inReplyTo,
          references: replyContext?.references,
          gmailThreadId: replyContext?.gmailThreadId,
          idempotencyKey: idempotencyKey || undefined,
        }),
      ).unwrap();

      message.success("Email sent");
      form.resetFields();
      setBodyHtml("");
      setFileList([]);
    } catch (err: any) {
      // error is shown via Redux state — no need for extra message.error
    }
  };

  const handleClose = () => {
    dispatch(closeCompose());
    form.resetFields();
    setBodyHtml("");
    setFileList([]);
  };

  const handleUploadChange = ({ fileList: newFileList }: { fileList: UploadFile[] }) => {
    if (newFileList.length > 5) {
      message.error("You can only attach up to 5 files.");
      return;
    }
    setFileList(newFileList);
  };

  const handleBeforeUpload = (file: File) => {
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      message.error(`${file.name} exceeds the 5MB size limit.`);
      return Upload.LIST_IGNORE;
    }
    return false;
  };

  const title = replyContext ? "Reply" : "New Message";

  return (
    <Modal
      title={title}
      open={isOpen}
      onCancel={handleClose}
      width={640}
      destroyOnClose
      footer={[
        <Button key="cancel" onClick={handleClose}>
          Cancel
        </Button>,
        <Button key="send" type="primary" loading={sending} onClick={handleSend}>
          Send
        </Button>,
      ]}
    >
      {error && <Alert message={error} type="error" showIcon style={{ marginBottom: 16, borderRadius: 8 }} />}

      <Form form={form} layout="vertical" requiredMark={false}>
        {/* From — profile selector */}
        <Form.Item
          name="profileId"
          label="From"
          initialValue={defaultProfileId}
          rules={[{ required: true, message: "Select a profile" }]}
        >
          <Select
            disabled={!!replyContext}
            options={activeProfiles.map((p: any) => ({
              value: p.id,
              label: `${p.displayName ?? p.email} (${p.provider.toUpperCase()})`,
            }))}
          />
        </Form.Item>

        <Form.Item name="to" label="To" rules={[{ required: true, message: "Recipient is required" }]}>
          <Input placeholder="recipient@example.com" />
        </Form.Item>

        <Form.Item name="cc" label="CC">
          <Input placeholder="cc@example.com" />
        </Form.Item>

        <Form.Item name="bcc" label="BCC">
          <Input placeholder="bcc@example.com" />
        </Form.Item>

        <Form.Item name="subject" label="Subject" rules={[{ required: true, message: "Subject is required" }]}>
          <Input placeholder="Subject" />
        </Form.Item>

        <Form.Item label="Body" required>
          <RichTextEditor value={bodyHtml} onChange={setBodyHtml} />
        </Form.Item>

        <Form.Item label="Attachments">
          <Upload fileList={fileList} beforeUpload={handleBeforeUpload} onChange={handleUploadChange} multiple>
            {fileList.length < 5 && <Button icon={<UploadOutlined />}>Attach Files</Button>}
          </Upload>
          <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
            Max 5MB per file. Maximum 5 files. Attachments stored but not processed until Phase 6.
          </div>
        </Form.Item>
      </Form>
    </Modal>
  );
}
