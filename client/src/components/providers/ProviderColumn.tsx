import { useState } from 'react';
import { Avatar, Button, Tooltip, Typography, Spin, Empty } from 'antd';
import { SyncOutlined, DeleteOutlined } from '@ant-design/icons';
import { TbMail } from 'react-icons/tb';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  selectProfile,
  deleteProfile,
  syncProfile,
  connectGmail,
  fetchProfiles,
} from '../../store/profileSlice';
import { fetchMessages, clearMessages } from '../../store/mailSlice';
import { Profile } from '../../store/profileSlice';
import AddImapModal from './AddImapModal';

const BORDER = '#334155';
const BG = '#1e293b';
const BG_HOVER = '#273548';
const BG_SELECTED = 'rgba(99,102,241,0.15)';

export default function ProviderColumn() {
  const dispatch = useAppDispatch();
  const { profiles, selectedProfileId, syncingId } = useAppSelector((s) => s.profiles);
  const [showImapModal, setShowImapModal] = useState(false);

  const handleSelectProfile = (profileId: string) => {
    dispatch(selectProfile(profileId));
    dispatch(clearMessages());
    dispatch(fetchMessages(profileId));
  };

  const handleConnectGmail = async () => {
    const result = await dispatch(connectGmail());
    if (connectGmail.fulfilled.match(result)) {
      window.open(result.payload, '_self');
    }
  };

  const handleSync = async (e: React.MouseEvent, profileId: string) => {
    e.stopPropagation();
    await dispatch(syncProfile(profileId));
    if (selectedProfileId === profileId) {
      dispatch(fetchMessages(profileId));
    }
  };

  const handleDelete = async (e: React.MouseEvent, profileId: string) => {
    e.stopPropagation();
    if (!confirm('Deactivate this profile? Emails will be preserved.')) return;
    await dispatch(deleteProfile(profileId));
    await dispatch(fetchProfiles());
  };

  const activeProfiles = profiles.filter((p) => p.status === 'active');

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: BG }}>
      {/* Header */}
      <div style={{ padding: '14px 16px', borderBottom: `1px solid ${BORDER}` }}>
        <Typography.Text
          style={{ fontSize: 11, fontWeight: 600, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }}
        >
          Accounts
        </Typography.Text>
      </div>

      {/* Profile list */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {activeProfiles.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={<span style={{ color: '#475569', fontSize: 12 }}>No accounts connected</span>}
            style={{ marginTop: 40 }}
          />
        ) : (
          activeProfiles.map((profile) => (
            <ProfileRow
              key={profile.id}
              profile={profile}
              selected={selectedProfileId === profile.id}
              syncing={syncingId === profile.id}
              onSelect={() => handleSelectProfile(profile.id)}
              onSync={(e) => handleSync(e, profile.id)}
              onDelete={(e) => handleDelete(e, profile.id)}
            />
          ))
        )}
      </div>

      {/* Connect buttons */}
      <div style={{ padding: '12px', borderTop: `1px solid ${BORDER}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Button
          block
          icon={<GmailIcon />}
          onClick={handleConnectGmail}
          style={{
            background: '#0f172a',
            borderColor: BORDER,
            color: '#94a3b8',
            textAlign: 'left',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          Connect Gmail
        </Button>
        <Button
          block
          icon={<TbMail size={14} />}
          onClick={() => setShowImapModal(true)}
          style={{
            background: '#0f172a',
            borderColor: BORDER,
            color: '#94a3b8',
            textAlign: 'left',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          Connect IMAP
        </Button>
      </div>

      {showImapModal && <AddImapModal onClose={() => setShowImapModal(false)} />}
    </div>
  );
}

function ProfileRow({
  profile, selected, syncing, onSelect, onSync, onDelete,
}: {
  profile: Profile;
  selected: boolean;
  syncing: boolean;
  onSelect: () => void;
  onSync: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
}) {
  return (
    <div
      onClick={onSelect}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '10px 14px',
        cursor: 'pointer',
        background: selected ? BG_SELECTED : 'transparent',
        borderRight: selected ? '2px solid #6366f1' : '2px solid transparent',
        transition: 'background 0.15s',
      }}
      onMouseEnter={(e) => { if (!selected) (e.currentTarget as HTMLDivElement).style.background = BG_HOVER; }}
      onMouseLeave={(e) => { if (!selected) (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
      className="group"
    >
      <Avatar
        size={32}
        style={{ background: '#312e81', color: '#a5b4fc', fontSize: 12, fontWeight: 700, flexShrink: 0 }}
      >
        {profile.email[0].toUpperCase()}
      </Avatar>

      <div style={{ flex: 1, minWidth: 0 }}>
        <Typography.Text
          ellipsis
          style={{ display: 'block', fontSize: 13, color: '#e2e8f0', fontWeight: selected ? 500 : 400 }}
        >
          {profile.displayName ?? profile.email}
        </Typography.Text>
        <Typography.Text style={{ fontSize: 11, color: '#475569' }}>
          {profile.provider.toUpperCase()}
        </Typography.Text>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }} onClick={(e) => e.stopPropagation()}>
        <Tooltip title="Sync">
          <Button
            type="text"
            size="small"
            disabled={syncing}
            icon={syncing ? <Spin size="small" /> : <SyncOutlined style={{ fontSize: 12 }} />}
            onClick={onSync}
            style={{ color: '#64748b', padding: '0 4px' }}
          />
        </Tooltip>
        <Tooltip title="Deactivate">
          <Button
            type="text"
            size="small"
            icon={<DeleteOutlined style={{ fontSize: 12 }} />}
            onClick={onDelete}
            style={{ color: '#64748b', padding: '0 4px' }}
            danger
          />
        </Tooltip>
      </div>
    </div>
  );
}

function GmailIcon() {
  return (
    <svg viewBox="0 0 24 24" width={14} height={14} fill="currentColor">
      <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
    </svg>
  );
}