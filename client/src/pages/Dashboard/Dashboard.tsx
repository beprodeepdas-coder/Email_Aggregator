import { useEffect } from 'react';
import { useAppDispatch } from 'store';
import { fetchProfiles } from 'store/profileSlice';
import ProviderColumn from 'components/providers/ProviderColumn';
import ThreadColumn from 'components/threads/ThreadColumn';
import MessageColumn from 'components/messages/MessagesColumn';

const BORDER = '#334155';

export default function Dashboard() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(fetchProfiles());
  }, []);

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 64px)', overflow: 'hidden', background: '#0f172a' }}>
      {/* Accounts column */}
      <div style={{ width: 220, flexShrink: 0, borderRight: `1px solid ${BORDER}`, overflowY: 'auto' }}>
        <ProviderColumn />
      </div>

      {/* Thread list column */}
      <div style={{ width: 300, flexShrink: 0, borderRight: `1px solid ${BORDER}`, overflowY: 'auto' }}>
        <ThreadColumn />
      </div>

      {/* Message view column */}
      <div style={{ flex: 1, minWidth: 0, overflowY: 'auto' }}>
        <MessageColumn />
      </div>
    </div>
  );
}