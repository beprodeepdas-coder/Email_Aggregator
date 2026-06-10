import { useState } from 'react';
import styles from './Dashboard.module.css';
import ProviderList from 'components/Dashboard/ProviderList';
import ThreadList from 'components/Dashboard/ThreadList';
import MessageDetail from 'components/Dashboard/MessageDetail';

export default function Dashboard() {
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [selectedThreadId, setSelectedThreadId]   = useState<string | null>(null);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);

  return (
    <div className={styles.container}>
      <div className={styles.column}>
        <ProviderList
          selectedProfileId={selectedProfileId}
          onSelectProfile={(id) => {
            setSelectedProfileId(id);
            setSelectedThreadId(null);
            setSelectedMessageId(null);
          }}
        />
      </div>

      <div className={styles.column}>
        <ThreadList
          profileId={selectedProfileId}
          selectedThreadId={selectedThreadId}
          onSelectThread={(threadId, messageId) => {
            setSelectedThreadId(threadId);
            setSelectedMessageId(messageId);
          }}
        />
      </div>

      <div className={styles.column}>
        <MessageDetail messageId={selectedMessageId} />
      </div>
    </div>
  );
}