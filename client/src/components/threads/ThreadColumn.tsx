import { Spin, Typography, Badge } from 'antd';
import { useAppDispatch, useAppSelector } from '../../store';
import { selectThread } from '../../store/mailSlice';
import { Message } from '../../store/mailSlice';

const BORDER = '#334155';
const BG = '#1e293b';
const BG_HOVER = '#273548';
const BG_SELECTED = 'rgba(99,102,241,0.15)';

function groupByThread(messages: Message[]): Map<string, Message[]> {
  const map = new Map<string, Message[]>();
  for (const msg of messages) {
    const group = map.get(msg.threadKey) ?? [];
    group.push(msg);
    map.set(msg.threadKey, group);
  }
  return map;
}

export default function ThreadColumn() {
  const dispatch = useAppDispatch();
  const { messages, selectedThreadKey, loading } = useAppSelector((s) => s.mail);
  const selectedProfileId = useAppSelector((s) => s.profiles.selectedProfileId);

  if (!selectedProfileId) {
    return <EmptyState message="Select an account to view emails" />;
  }

  if (loading) {
    return (
      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: BG, borderRight: `1px solid ${BORDER}` }}>
        <Spin />
      </div>
    );
  }

  if (messages.length === 0) {
    return <EmptyState message="No emails — try syncing" />;
  }

  const threadMap = groupByThread(messages);
  const threads = Array.from(threadMap.entries())
    .map(([threadKey, msgs]) => ({
      threadKey,
      latest: msgs.reduce((a, b) =>
        new Date(a.receivedAt) > new Date(b.receivedAt) ? a : b
      ),
      count: msgs.length,
    }))
    .sort((a, b) =>
      new Date(b.latest.receivedAt).getTime() - new Date(a.latest.receivedAt).getTime()
    );

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: BG, borderRight: `1px solid ${BORDER}` }}>
      <div style={{ padding: '14px 16px', borderBottom: `1px solid ${BORDER}` }}>
        <Typography.Text
          style={{ fontSize: 11, fontWeight: 600, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }}
        >
          Inbox
        </Typography.Text>
      </div>

      <div style={{ flex: 1, overflowY: 'auto' }}>
        {threads.map(({ threadKey, latest, count }) => (
          <ThreadRow
            key={threadKey}
            message={latest}
            messageCount={count}
            selected={selectedThreadKey === threadKey}
            onClick={() => dispatch(selectThread(threadKey))}
          />
        ))}
      </div>
    </div>
  );
}

function ThreadRow({
  message, messageCount, selected, onClick,
}: {
  message: Message;
  messageCount: number;
  selected: boolean;
  onClick: () => void;
}) {
  const isUnread = message.tags.includes('unread');

  return (
    <div
      onClick={onClick}
      style={{
        padding: '10px 14px',
        cursor: 'pointer',
        borderBottom: `1px solid ${BORDER}`,
        borderRight: selected ? '2px solid #6366f1' : '2px solid transparent',
        background: selected ? BG_SELECTED : 'transparent',
        transition: 'background 0.15s',
      }}
      onMouseEnter={(e) => { if (!selected) (e.currentTarget as HTMLDivElement).style.background = BG_HOVER; }}
      onMouseLeave={(e) => { if (!selected) (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
        <Typography.Text
          ellipsis
          style={{
            fontSize: 13,
            fontWeight: isUnread ? 600 : 400,
            color: isUnread ? '#f1f5f9' : '#cbd5e1',
            flex: 1,
            minWidth: 0,
          }}
        >
          {message.from.name ?? message.from.address}
        </Typography.Text>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, marginLeft: 8 }}>
          {messageCount > 1 && (
            <span style={{
              fontSize: 10,
              background: '#334155',
              color: '#94a3b8',
              borderRadius: 10,
              padding: '1px 6px',
              fontWeight: 500,
            }}>
              {messageCount}
            </span>
          )}
          <Typography.Text style={{ fontSize: 11, color: '#475569' }}>
            {formatDate(message.receivedAt)}
          </Typography.Text>
        </div>
      </div>

      <Typography.Text
        ellipsis
        style={{ fontSize: 12, color: isUnread ? '#94a3b8' : '#475569', display: 'block' }}
      >
        {message.subject ?? '(no subject)'}
      </Typography.Text>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: BG, borderRight: `1px solid ${BORDER}` }}>
      <Typography.Text style={{ fontSize: 13, color: '#475569' }}>{message}</Typography.Text>
    </div>
  );
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const days = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (days === 0) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (days === 1) return 'Yesterday';
  if (days < 7) return date.toLocaleDateString([], { weekday: 'short' });
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}