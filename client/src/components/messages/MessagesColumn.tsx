// src/components/mail/MessageColumn.tsx

import { useState, useRef, useEffect } from "react";
import { Typography, Tag, Button, Tooltip, Spin } from "antd";
import { EnterOutlined as ReplyOutlined, StarOutlined, DownloadOutlined, FileOutlined } from "@ant-design/icons";
import { useAppSelector, useAppDispatch } from "../../store";
import { Message } from "../../store/mailSlice";
import { openReply } from "../../store/composeSlice";
import { fetchAttachments, AttachmentMeta } from "../../store/attachmentSlice";

const BORDER = "#334155";
const BG_PAGE = "#1e293b";
const BG_CARD_UNREAD = "#2d2f31";
const BG_CARD_READ = "#1e293b";
const TEXT_PRIMARY = "#e3e3e3";
const TEXT_SECONDARY = "#c4c7c5";

export default function MessageColumn() {
  const { messages, selectedThreadKey } = useAppSelector((s) => s.mail);
  
  if (!selectedThreadKey) {
    return <EmptyState message="Select an item to read" />;
  }

  const thread = messages
    .filter((m) => m.threadKey === selectedThreadKey)
    .sort((a, b) => new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime());

  if (thread.length === 0) {
    return <EmptyState message="No messages in thread" />;
  }

  const subject = thread[0].subject ?? "(no subject)";
  const tags = thread[0].tags ?? "INBOX";

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", background: BG_PAGE }}>
      
      <div
        style={{
          padding: "12px 16px",
          borderBottom: `1px solid ${BORDER}`,
          flexShrink: 0,
          background: BG_PAGE,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, paddingLeft: 4 }}>
          <Typography.Title level={4} style={{ margin: 0, color: TEXT_PRIMARY, fontWeight: 400, fontSize: 22 }}>
            {subject}
          </Typography.Title>
          <Tag
            color="default"
            style={{ background: "#333537", border: "none", borderRadius: 4, color: TEXT_SECONDARY, fontSize: 11 }}
          >
            {tags}
          </Tag>
        </div>
      </div>

      <div
        style={{ flex: 1, overflowY: "auto", padding: "0 16px 24px 16px", display: "flex", flexDirection: "column" }}
      >
        {thread.map((message, index) => {
          const isLastMessage = index === thread.length - 1;
          return (
            <MessageCard
              key={message._id}
              message={message}
              defaultExpanded={isLastMessage || message.tags.includes("unread")}
            />
          );
        })}
      </div>
    </div>
  );
}

function MessageCard({ message, defaultExpanded }: { message: Message; defaultExpanded: boolean }) {
  const dispatch = useAppDispatch();
  const selectedProfileId = useAppSelector((s) => s.profiles.selectedProfileId);
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const attachments = useAppSelector((s) => s.attachments.byMessageId[message._id] ?? []);
  const attachmentLoading = useAppSelector((s) => s.attachments.loadingMessageIds.includes(message._id));

  // Fetch attachments when card is expanded — only fetches once due to Redux cache
  useEffect(() => {
    if (isExpanded && attachments.length === 0 && !attachmentLoading) {
      dispatch(fetchAttachments(message._id));
    }
  }, [isExpanded]);

  const handleReply = (e: React.MouseEvent) => {
    e.stopPropagation();
    const originalSubject = message.subject ?? "";
    const reSubject = originalSubject.toLowerCase().startsWith("re:") ? originalSubject : `Re: ${originalSubject}`;
    const existingRefs = message.references ?? [];
    const newReferences = [...existingRefs, message.messageId].filter(Boolean);

    dispatch(
      openReply({
        inReplyTo: message.messageId,
        references: newReferences,
        to: message.from.address,
        subject: reSubject,
        profileId: selectedProfileId ?? "",
      }),
    );
  };

  const handleIframeLoad = () => {
    if (iframeRef.current?.contentWindow) {
      const body = iframeRef.current.contentWindow.document.body;
      if (body) {
        iframeRef.current.style.height = `${body.scrollHeight + 20}px`;
      }
    }
  };

  const cleanSnippet = message.bodyText ? message.bodyText.substring(0, 80).replace(/\s+/g, " ") : "(No content)";
  const senderDisplayName = message.from.name || message.from.address.split("@")[0];

  // Only show downloadable attachments — skip inline (cid:) ones
  const downloadableAttachments = attachments.filter((a) => a.status === "available" || a.status === "stored_inline");

  return (
    <div
      style={{
        borderBottom: `1px solid ${BORDER}`,
        background: message.tags.includes("unread") && !isExpanded ? BG_CARD_UNREAD : BG_CARD_READ,
        transition: "background 0.15s ease",
      }}
    >
      {/* ─── COLLAPSED ─── */}
      {!isExpanded ? (
        <div
          onClick={() => setIsExpanded(true)}
          style={{
            padding: "14px 8px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            cursor: "pointer",
            gap: 16,
          }}
        >
          <div style={{ minWidth: 0, flex: 1, display: "flex", alignItems: "center", gap: 24 }}>
            <Typography.Text
              strong={message.tags.includes("unread")}
              style={{ width: 180, flexShrink: 0, fontSize: 14, color: TEXT_PRIMARY }}
              ellipsis
            >
              {senderDisplayName}
            </Typography.Text>
            <Typography.Text style={{ fontSize: 13, color: TEXT_SECONDARY }} ellipsis>
              {cleanSnippet}...
            </Typography.Text>
          </div>
          <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 12 }}>
            <Typography.Text style={{ fontSize: 12, color: TEXT_SECONDARY, whiteSpace: "nowrap" }}>
              {new Date(message.receivedAt).toLocaleDateString([], { month: "short", day: "numeric" })}
            </Typography.Text>
          </div>
        </div>
      ) : (
        /* ─── EXPANDED ─── */
        <div style={{ padding: "20px 8px 16px 8px" }}>
          {/* Header */}
<div
  onClick={() => setIsExpanded(false)}
  style={{
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
    cursor: "pointer",
  }}
>
  <div style={{ minWidth: 0, flex: 1, display: "flex", gap: 12 }}>
    <div
      style={{
        width: 40,
        height: 40,
        borderRadius: "50%",
        background: "#004b93",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <span style={{ color: "#e3e3e3", fontWeight: 500, fontSize: 16 }}>
        {senderDisplayName.charAt(0).toUpperCase()}
      </span>
    </div>
    
    <div style={{ minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        <Typography.Text strong style={{ fontSize: 14, color: TEXT_PRIMARY }}>
          {message.from.name || senderDisplayName}
        </Typography.Text>
        <Typography.Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>
          {`<${message.from.address}>`}
        </Typography.Text>
      </div>

      {/* ─── TO FIELD ─── */}
      <Typography.Text
        ellipsis
        style={{ fontSize: 12, color: TEXT_SECONDARY, display: "block", marginTop: 2 }}
      >
        to {message.to?.map((t) => t.name || t.address).join(", ") || "(No recipients)"}
      </Typography.Text>

      {/* ─── CC FIELD ─── */}
      {message.cc && message.cc.length > 0 && (
        <Typography.Text
          ellipsis
          style={{ fontSize: 12, color: TEXT_SECONDARY, display: "block", marginTop: 1 }}
        >
          cc: {message.cc.map((c) => c.name || c.address).join(", ")}
        </Typography.Text>
      )}

      {/* ─── BCC FIELD ─── */}
      {message.bcc && message.bcc.length > 0 && (
        <Typography.Text
          ellipsis
          style={{ fontSize: 12, color: TEXT_SECONDARY, display: "block", marginTop: 1 }}
        >
          bcc: {message.bcc.map((b) => b.name || b.address).join(", ")}
        </Typography.Text>
      )}
    </div>
  </div>

  <div
    style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 8 }}
    onClick={(e) => e.stopPropagation()}
  >
    <Typography.Text style={{ fontSize: 12, color: TEXT_SECONDARY, marginRight: 8 }}>
      {new Date(message.receivedAt).toLocaleString([], {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })}
    </Typography.Text>
    <Tooltip title="Reply">
      <Button
        type="text"
        shape="circle"
        icon={<ReplyOutlined style={{ color: TEXT_SECONDARY }} />}
        onClick={handleReply}
      />
    </Tooltip>
  </div>
</div>

          {/* Body */}
          <div style={{ padding: "24px 0 16px 52px" }}>
            {message.bodyHtml ? (
              <iframe
                ref={iframeRef}
                srcDoc={`
                  <html>
                    <head>
                      <style>
                        body {
                          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                          font-size: 14px;
                          color: ${TEXT_PRIMARY};
                          background-color: transparent;
                          line-height: 1.6;
                          margin: 0;
                          padding: 0;
                        }
                      </style>
                    </head>
                    <body>${message.bodyHtml}</body>
                  </html>
                `}
                onLoad={handleIframeLoad}
                style={{ width: "100%", border: "none", background: "transparent" }}
                sandbox="allow-same-origin"
                title="Email body"
              />
            ) : (
              <Typography.Paragraph
                style={{ fontSize: 14, color: TEXT_PRIMARY, whiteSpace: "pre-wrap", margin: 0, lineHeight: 1.6 }}
              >
                {message.bodyText ?? "(empty)"}
              </Typography.Paragraph>
            )}
          </div>

          {/* ─── Attachments ─── */}
          <AttachmentList attachments={downloadableAttachments} loading={attachmentLoading} />

          {/* Reply button */}
          <div style={{ paddingLeft: 52, marginTop: 8 }}>
            <Button
              icon={<ReplyOutlined />}
              onClick={handleReply}
              style={{
                borderRadius: 100,
                backgroundColor: "transparent",
                borderColor: BORDER,
                color: TEXT_PRIMARY,
                fontWeight: 500,
                padding: "0 24px",
                height: 36,
              }}
            >
              Reply
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Attachment List ───────────────────────────────────────────────────────────

function AttachmentList({ attachments, loading }: { attachments: AttachmentMeta[]; loading: boolean }) {
  if (loading) {
    return (
      <div style={{ paddingLeft: 52, paddingBottom: 12 }}>
        <Spin size="small" />
      </div>
    );
  }

  if (attachments.length === 0) return null;

  return (
    <div
      style={{
        paddingLeft: 52,
        paddingBottom: 16,
        display: "flex",
        flexWrap: "wrap",
        gap: 8,
      }}
    >
      {attachments.map((att) => (
        <AttachmentChip key={att._id} attachment={att} />
      ))}
    </div>
  );
}

function AttachmentChip({ attachment }: { attachment: AttachmentMeta }) {
  const isAvailable = attachment.status === "available" || attachment.status === "stored_inline";
  const isPending = attachment.status === "pending_fetch" || attachment.status === "fetching";
  const isFailed = attachment.status === "failed";

  const token = useAppSelector((s) => s.auth.token); // Pull token from store
  
  
  const handleDownload = async () => {
    if (!isAvailable) return;

    try {
      // 1. Fetch file data manually using standard fetch (or Axios)
      const response = await fetch(`${import.meta.env.VITE_APP_API_URL}/attachments/${attachment._id}/download`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`, // Header is sent safely here!
        },
      });

      if (!response.ok) throw new Error("Download failed");

      // 2. Convert response stream to a binary Blob
      const blob = await response.blob();

      // 3. Create a temporary local URL for the blob asset
      const blobUrl = window.URL.createObjectURL(blob);

      // 4. Create an invisible anchor tag and programmatically click it
      const link = document.createElement("a");
      link.href = blobUrl;
      link.setAttribute("download", attachment.filename); // Forces download layout
      document.body.appendChild(link);
      link.click();

      // 5. Clean up from memory
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Error downloading file:", error);
    }
  };

  return (
    <Tooltip
      title={
        isPending
          ? "Still downloading..."
          : isFailed
            ? `Failed: ${attachment.error ?? "unknown error"}`
            : `${formatBytes(attachment.size)} — click to download`
      }
    >
      <div
        onClick={handleDownload}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "6px 10px",
          borderRadius: 6,
          border: `1px solid ${isFailed ? "#7f1d1d" : BORDER}`,
          background: isFailed ? "#1c0a0a" : "#0f172a",
          cursor: isAvailable ? "pointer" : "default",
          opacity: isPending ? 0.6 : 1,
          transition: "background 0.15s",
          maxWidth: 220,
        }}
        onMouseEnter={(e) => {
          if (isAvailable) (e.currentTarget as HTMLDivElement).style.background = "#1e2d45";
        }}
        onMouseLeave={(e) => {
          if (isAvailable) (e.currentTarget as HTMLDivElement).style.background = "#0f172a";
        }}
      >
        <FileOutlined style={{ color: isFailed ? "#ef4444" : "#6366f1", fontSize: 14, flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <Typography.Text ellipsis style={{ fontSize: 12, color: TEXT_PRIMARY, display: "block", maxWidth: 150 }}>
            {attachment.filename}
          </Typography.Text>
          <Typography.Text style={{ fontSize: 10, color: TEXT_SECONDARY }}>
            {isPending ? "Processing..." : isFailed ? "Failed" : formatBytes(attachment.size)}
          </Typography.Text>
        </div>
        {isAvailable && <DownloadOutlined style={{ color: TEXT_SECONDARY, fontSize: 12, flexShrink: 0 }} />}
        {isPending && <Spin size="small" style={{ flexShrink: 0 }} />}
      </div>
    </Tooltip>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function EmptyState({ message }: { message: string }) {
  return (
    <div
      style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: BG_PAGE }}
    >
      <Typography.Text style={{ fontSize: 14, color: TEXT_SECONDARY }}>{message}</Typography.Text>
    </div>
  );
}
