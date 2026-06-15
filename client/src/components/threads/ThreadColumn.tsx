import { useRef } from 'react';
import { Spin, Typography, Input } from 'antd';
import { SearchOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { useAppDispatch, useAppSelector } from '../../store';
import { selectThread } from '../../store/mailSlice';
import { searchMessages, clearSearch, setQuery } from '../../store/searchSlice';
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
  const { query, results, loading: searchLoading, isActive } = useAppSelector((s) => s.search);

  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (!selectedProfileId) {
    return <EmptyState message="Select an account to view emails" />;
  }

  const handleSearchChange = (value: string) => {
    dispatch(setQuery(value));
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!value.trim()) return;

    // Debounce — wait 400ms after user stops typing
    searchTimeout.current = setTimeout(() => {
      dispatch(searchMessages({ q: value.trim(), profileId: selectedProfileId }));
    }, 400);
  };

  const handleClearSearch = () => {
    dispatch(clearSearch());
  };

  // Decide which messages to show
  const displayMessages = isActive ? results : messages;
  const isLoading = isActive ? searchLoading : loading;

  if (isLoading) {
    return (
      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: BG, borderRight: `1px solid ${BORDER}` }}>
        <Spin />
      </div>
    );
  }

  const threadMap = groupByThread(displayMessages);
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
      {/* Header */}
      <div style={{ padding: '10px 12px', borderBottom: `1px solid ${BORDER}` }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <Typography.Text style={{ fontSize: 11, fontWeight: 600, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            {isActive ? `Results for "${query}"` : 'Inbox'}
          </Typography.Text>
          {isActive && (
            <CloseCircleOutlined
              onClick={handleClearSearch}
              style={{ color: '#64748b', cursor: 'pointer', fontSize: 14 }}
            />
          )}
        </div>

        {/* Inline search bar */}
        <Input
          size="small"
          placeholder="Search in inbox..."
          prefix={<SearchOutlined style={{ color: '#475569' }} />}
          value={query}
          onChange={(e) => handleSearchChange(e.target.value)}
          style={{
            background: '#0f172a',
            borderColor: '#334155',
            color: '#f1f5f9',
            fontSize: 12,
          }}
          allowClear
          onClear={handleClearSearch}
        />
      </div>

      {/* Thread list */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {threads.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 120 }}>
            <Typography.Text style={{ fontSize: 12, color: '#475569' }}>
              {isActive ? 'No results found' : 'No emails — try syncing'}
            </Typography.Text>
          </div>
        ) : (
          threads.map(({ threadKey, latest, count }) => (
            <ThreadRow
              key={threadKey}
              message={latest}
              messageCount={count}
              selected={selectedThreadKey === threadKey}
              onClick={() => dispatch(selectThread(threadKey))}
              highlight={isActive ? query : undefined}
            />
          ))
        )}
      </div>
    </div>
  );
}

function ThreadRow({
  message, messageCount, selected, onClick, highlight,
}: {
  message: Message;
  messageCount: number;
  selected: boolean;
  onClick: () => void;
  highlight?: string;
}) {
  const isUnread = message.tags.includes('unread');

  const highlightText = (text: string, query?: string): React.ReactNode => {
    if (!query) return text;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark style={{ background: '#312e81', color: '#a5b4fc', borderRadius: 2, padding: '0 2px' }}>
          {text.slice(idx, idx + query.length)}
        </mark>
        {text.slice(idx + query.length)}
      </>
    );
  };

  const senderName = message.from.name ?? message.from.address;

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
          style={{ fontSize: 13, fontWeight: isUnread ? 600 : 400, color: isUnread ? '#f1f5f9' : '#cbd5e1', flex: 1, minWidth: 0 }}
        >
          {highlightText(senderName, highlight)}
        </Typography.Text>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, marginLeft: 8 }}>
          {messageCount > 1 && (
            <span style={{ fontSize: 10, background: '#334155', color: '#94a3b8', borderRadius: 10, padding: '1px 6px', fontWeight: 500 }}>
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
        {highlightText(message.subject ?? '(no subject)', highlight)}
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