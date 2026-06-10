import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../../store';
import styles from '../../styles/ThreadList.module.css';
import { fetchMessages } from 'store/mailSlice';

interface Props {
  profileId: string | null;
  selectedThreadId: string | null;
  onSelectThread: (threadId: string, messageId: string) => void;
}

export default function ThreadList({ profileId, selectedThreadId, onSelectThread }: Props) {
  const dispatch  = useDispatch<AppDispatch>();
  const { messages, loading } = useSelector((s: RootState) => s.mail);

  useEffect(() => {
    if (profileId) dispatch(fetchMessages(profileId));
  }, [profileId, dispatch]);

  if (!profileId) return (
    <div className={styles.empty}>Select a provider to see threads.</div>
  );

  if (loading) return <div className={styles.empty}>Loading threads...</div>;

  if (!messages.length) return (
    <div className={styles.empty}>No messages found.</div>
  );

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>Threads</div>
      {messages.map(msg => (
        <div
          key={msg._id}
          className={`${styles.item} ${selectedThreadId === msg.threadId ? styles.active : ''} ${!msg.isRead ? styles.unread : ''}`}
          onClick={() => onSelectThread(msg.threadId, msg._id)}
        >
          <div className={styles.from}>{msg.from}</div>
          <div className={styles.subject}>{msg.subject || '(no subject)'}</div>
          <div className={styles.snippet}>{msg.snippet}</div>
          <div className={styles.date}>
            {new Date(msg.date).toLocaleDateString()}
          </div>
        </div>
      ))}
    </div>
  );
}