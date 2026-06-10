import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { RootState, AppDispatch } from "../../store";
import styles from "../../styles/MessageDetail.module.css";
import { fetchMessageById } from "store/mailSlice";
import { PaperClipOutlined, DownloadOutlined } from '@ant-design/icons';
import { Button } from 'antd';

interface Props {
  messageId: string | null;
}

export default function MessageDetail({ messageId }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const { selectedMessage, loading } = useSelector((s: RootState) => s.mail);
  const [attachments, setAttachments] = useState<any[]>([]);

  useEffect(() => {
    if (selectedMessage?._id) {
      fetch(`http://localhost:8000/mail/attachments/${selectedMessage._id}`)
        .then((r) => r.json())
        .then((data) => setAttachments(data.attachments || []));
    }
  }, [selectedMessage?._id]);

  useEffect(() => {
    if (messageId) dispatch(fetchMessageById(messageId));
  }, [messageId, dispatch]);

  if (!messageId) return <div className={styles.empty}>Select a thread to read.</div>;

  if (loading) return <div className={styles.empty}>Loading message...</div>;

  if (!selectedMessage) return <div className={styles.empty}>Message not found.</div>;

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <h2 className={styles.subject}>{selectedMessage.subject || "(no subject)"}</h2>
        <div className={styles.meta}>
          <span>
            <strong>From:</strong> {selectedMessage.from}
          </span>
          <span>
            <strong>To:</strong> {selectedMessage.to?.join(", ")}
          </span>
          <span>
            <strong>Date:</strong> {new Date(selectedMessage.date).toLocaleString()}
          </span>
        </div>
        <div className={styles.tags}>
          {selectedMessage.tags?.map((tag) => (
            <span key={tag} className={styles.tag}>
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className={styles.body}>
        {selectedMessage.bodyHtml ? (
          <iframe
            srcDoc={selectedMessage.bodyHtml}
            title="email-body"
            className={styles.iframe}
            sandbox="allow-same-origin"
          />
        ) : (
          <pre className={styles.plain}>{selectedMessage.bodyPlain}</pre>
        )}
      </div>

      {attachments.length > 0 && (
        <div style={{ padding: "12px 24px", borderTop: "1px solid #f0f0f0" }}>
          <p style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>
            <PaperClipOutlined /> Attachments ({attachments.length})
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {attachments.map((att: any) => (
              <div
                key={att._id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 12px",
                  border: "1px solid #e5e7eb",
                  borderRadius: 6,
                  fontSize: 13,
                }}
              >
                <PaperClipOutlined />
                <span>{att.filename}</span>
                <span style={{ color: "#888", fontSize: 11 }}>{(att.size / 1024).toFixed(1)} KB</span>
                {att.inlineData && (
                  <Button
                    type="text"
                    size="small"
                    icon={<DownloadOutlined />}
                    onClick={() => {
                      const link = document.createElement("a");
                      link.href = `data:${att.mimeType};base64,${att.inlineData}`;
                      link.download = att.filename;
                      link.click();
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
