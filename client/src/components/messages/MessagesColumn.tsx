import { Typography, Tag } from 'antd';
import { useAppSelector } from '../../store';
import { Message } from '../../store/mailSlice';

const BORDER = '#334155';
const BG_PAGE = '#0f172a';
const BG_CARD = '#1e293b';

export default function MessageColumn() {
  const { messages, selectedThreadKey } = useAppSelector((s) => s.mail);

  if (!selectedThreadKey) {
    return <EmptyState message="Select a conversation" />;
  }

  const thread = messages
    .filter((m) => m.threadKey === selectedThreadKey)
    .sort((a, b) => new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime());

  if (thread.length === 0) {
    return <EmptyState message="No messages in thread" />;
  }

  const subject = thread[0].subject ?? '(no subject)';

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: BG_PAGE }}>
      {/* Thread header */}
      <div style={{ padding: '16px 24px', borderBottom: `1px solid ${BORDER}`, flexShrink: 0, background: BG_CARD }}>
        <Typography.Title
          level={5}
          ellipsis
          style={{ margin: 0, color: '#f1f5f9' }}
        >
          {subject}
        </Typography.Title>
        <Typography.Text style={{ fontSize: 12, color: '#475569', marginTop: 2, display: 'block' }}>
          {thread.length} message{thread.length !== 1 ? 's' : ''}
        </Typography.Text>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {thread.map((message) => (
          <MessageCard key={message._id} message={message} />
        ))}
      </div>
    </div>
  );
}

function MessageCard({ message }: { message: Message }) {
  return (
    <div style={{
      background: BG_CARD,
      borderRadius: 0,
      border: `1px solid ${BORDER}`,
      overflow: 'hidden',
    }}>
      {/* Message meta */}
      <div style={{
        padding: '12px 16px',
        borderBottom: `1px solid ${BORDER}`,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 16,
      }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <Typography.Text
            strong
            ellipsis
            style={{ display: 'block', fontSize: 13, color: '#e2e8f0' }}
          >
            {message.from.name
              ? `${message.from.name} <${message.from.address}>`
              : message.from.address}
          </Typography.Text>
          <Typography.Text
            ellipsis
            style={{ fontSize: 12, color: '#475569', display: 'block', marginTop: 2 }}
          >
            To: {message.to.map((t) => t.address).join(', ')}
          </Typography.Text>
        </div>

        <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          <Typography.Text style={{ fontSize: 12, color: '#475569', whiteSpace: 'nowrap' }}>
            {new Date(message.receivedAt).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Typography.Text>
          {message.tags.includes('unread') && (
            <Tag color="blue" style={{ fontSize: 10, margin: 0, lineHeight: '8px' }}>Unread</Tag>
          )}
        </div>
      </div>

      {/* Body */}
      <div style={{ padding: '8px' }}>
        {message.bodyHtml ? (
          <iframe
            srcDoc={message.bodyHtml}
            style={{ width: '100%', height: '100%', minHeight: 300, border: 'none', borderRadius: 0, background: '#fff' }}
            sandbox="allow-same-origin"
            title="Email body"
          />
        ) : (
          <Typography.Paragraph
            style={{
              fontSize: 13,
              color: '#94a3b8',
              whiteSpace: 'pre-wrap',
              margin: 0,
              lineHeight: 1.7,
              fontFamily: 'inherit',
            }}
          >
            {message.bodyText ?? '(empty)'}
          </Typography.Paragraph>
        )}
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: BG_PAGE }}>
      <Typography.Text style={{ fontSize: 13, color: '#475569' }}>{message}</Typography.Text>
    </div>
  );
}