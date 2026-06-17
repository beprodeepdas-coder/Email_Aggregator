// src/pages/Profiles.tsx

import { useState } from 'react';
import {
  Typography, Button, Tag, Modal, Form, Input, Switch,
  Select, Tooltip, Popconfirm, message, Spin, Empty, Alert,
} from 'antd';
import {
  PlusOutlined, DeleteOutlined, ReloadOutlined,
  MailOutlined, BranchesOutlined, CheckOutlined,
} from '@ant-design/icons';
import { useAppDispatch, useAppSelector } from '../../store';
import {
  fetchProfiles, addImapProfile, deleteProfile,
  syncProfile, updateFallbacks, connectGmail, Profile,
} from '../../store/profileSlice';

const BG         = '#0f172a';
const CARD_BG    = '#1e293b';
const BORDER     = '#334155';
const TEXT_PRIMARY   = '#f1f5f9';
const TEXT_SECONDARY = '#64748b';

// ─── Status badge ─────────────────────────────────────────────────────────────

function statusTag(status: Profile['status']) {
  const map: Record<string, string> = {
    active:     'success',
    inactive:   'default',
    unverified: 'warning',
  };
  return <Tag color={map[status] ?? 'default'}>{status}</Tag>;
}

// ─── Profile Card ─────────────────────────────────────────────────────────────

function ProfileCard({
  profile,
  allProfiles,
  isSyncing,
  isUpdatingFallback,
}: {
  profile:            Profile;
  allProfiles:        Profile[];
  isSyncing:          boolean;
  isUpdatingFallback: boolean;
}) {
  const dispatch = useAppDispatch();
  const [showFallback, setShowFallback] = useState(false);
  const [pendingFallbacks, setPendingFallbacks] = useState<string[]>(
    profile.fallbackProfiles ?? []
  );

  // Other active profiles excluding this one
  const otherProfiles = allProfiles.filter(
    (p) => p.id !== profile.id && p.status === 'active'
  );

  const handleSync = () => {
    dispatch(syncProfile({ profileId: profile.id }));
  };

  const handleDelete = async () => {
    await dispatch(deleteProfile(profile.id));
    message.success('Profile deactivated');
  };

  const handleSaveFallbacks = async () => {
    const result = await dispatch(updateFallbacks({
      profileId:          profile.id,
      fallbackProfileIds: pendingFallbacks,
    }));
    if (updateFallbacks.fulfilled.match(result)) {
      message.success('Fallback chain saved');
      setShowFallback(false);
    } else {
      message.error(result.payload as string ?? 'Failed to save fallbacks');
    }
  };

  return (
    <div style={{
      background:   CARD_BG,
      border:       `1px solid ${BORDER}`,
      borderRadius: 10,
      padding:      '16px 20px',
      marginBottom: 12,
    }}>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <MailOutlined style={{ color: '#6366f1', fontSize: 16 }} />
            <Typography.Text strong style={{ color: TEXT_PRIMARY, fontSize: 14 }}>
              {profile.displayName ?? profile.email}
            </Typography.Text>
            <Tag color={profile.provider === 'gmail' ? 'red' : 'blue'} style={{ fontSize: 11 }}>
              {profile.provider.toUpperCase()}
            </Tag>
            {statusTag(profile.status)}
          </div>

          <Typography.Text style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginTop: 3 }}>
            {profile.email}
          </Typography.Text>

          {profile.lastSyncAt && (
            <Typography.Text style={{ fontSize: 11, color: TEXT_SECONDARY, display: 'block', marginTop: 2 }}>
              Last sync: {new Date(profile.lastSyncAt).toLocaleString()}
            </Typography.Text>
          )}

          {/* Fallback chain summary */}
          {(profile.fallbackProfiles ?? []).length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              <BranchesOutlined style={{ color: TEXT_SECONDARY, fontSize: 12 }} />
              <Typography.Text style={{ fontSize: 11, color: TEXT_SECONDARY }}>Fallbacks:</Typography.Text>
              {profile.fallbackProfiles.map((fbId, i) => {
                const fb = allProfiles.find((p) => p.id === fbId);
                return (
                  <Tag key={fbId} style={{ fontSize: 11, margin: 0 }}>
                    {i + 1}. {fb?.email ?? fbId}
                  </Tag>
                );
              })}
            </div>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <Tooltip title="Sync now">
            <Button
              size="small"
              icon={<ReloadOutlined spin={isSyncing} />}
              onClick={handleSync}
              disabled={isSyncing || profile.status !== 'active'}
              style={{ borderColor: BORDER, color: TEXT_PRIMARY, background: 'transparent' }}
            />
          </Tooltip>

          <Tooltip title="Configure fallback chain">
            <Button
              size="small"
              icon={<BranchesOutlined />}
              onClick={() => {
                setPendingFallbacks(profile.fallbackProfiles ?? []);
                setShowFallback(true);
              }}
              disabled={profile.status !== 'active'}
              style={{ borderColor: BORDER, color: TEXT_PRIMARY, background: 'transparent' }}
            />
          </Tooltip>

          <Tooltip title="Deactivate profile">
            <Popconfirm
              title="Deactivate this profile?"
              description="Emails are preserved. The profile can be re-added later."
              onConfirm={handleDelete}
              okText="Deactivate"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
            >
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                disabled={profile.status === 'inactive'}
                style={{ background: 'transparent' }}
              />
            </Popconfirm>
          </Tooltip>
        </div>
      </div>

      {/* Fallback configuration modal */}
      <Modal
        title={`Fallback chain for ${profile.email}`}
        open={showFallback}
        onCancel={() => setShowFallback(false)}
        footer={[
          <Button key="cancel" onClick={() => setShowFallback(false)}>Cancel</Button>,
          <Button
            key="save"
            type="primary"
            icon={<CheckOutlined />}
            loading={isUpdatingFallback}
            onClick={handleSaveFallbacks}
          >
            Save
          </Button>,
        ]}
      >
        <Typography.Paragraph style={{ fontSize: 13, color: TEXT_SECONDARY, marginBottom: 16 }}>
          If sending fails from <strong>{profile.email}</strong>, the system will try these profiles
          in order. The email will be sent from the fallback profile's real address.
        </Typography.Paragraph>

        {otherProfiles.length === 0 ? (
          <Alert
            type="info"
            message="No other active profiles available as fallbacks."
            showIcon
          />
        ) : (
          <Select
            mode="multiple"
            style={{ width: '100%' }}
            placeholder="Select fallback profiles in priority order"
            value={pendingFallbacks}
            onChange={setPendingFallbacks}
            options={otherProfiles.map((p) => ({
              value: p.id,
              label: `${p.displayName ?? p.email} (${p.provider.toUpperCase()})`,
            }))}
            maxCount={5}
          />
        )}

        {pendingFallbacks.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <Typography.Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>
              Fallback order:
            </Typography.Text>
            <ol style={{ margin: '6px 0 0 0', paddingLeft: 20 }}>
              {pendingFallbacks.map((id) => {
                const p = allProfiles.find((x) => x.id === id);
                return (
                  <li key={id} style={{ fontSize: 13, color: TEXT_PRIMARY }}>
                    {p?.email ?? id}
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ─── Add IMAP Modal ───────────────────────────────────────────────────────────

function AddImapModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const [form]   = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState<string | null>(null);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      setError(null);

      const result = await dispatch(addImapProfile({
        email:       values.email,
        displayName: values.displayName,
        appPassword: values.appPassword,
        imapHost:    values.imapHost,
        imapPort:    Number(values.imapPort),
        imapSecure:  values.imapSecure ?? true,
        smtpHost:    values.smtpHost,
        smtpPort:    Number(values.smtpPort),
        smtpSecure:  values.smtpSecure ?? true,
      }));

      if (addImapProfile.fulfilled.match(result)) {
        message.success('Profile added successfully');
        form.resetFields();
        onClose();
      } else {
        setError(result.payload as string ?? 'Failed to add profile');
      }
    } catch {
      // form validation error — antd handles display
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="Connect IMAP Account"
      open={open}
      onCancel={() => { form.resetFields(); setError(null); onClose(); }}
      width={520}
      footer={[
        <Button key="cancel" onClick={() => { form.resetFields(); setError(null); onClose(); }}>
          Cancel
        </Button>,
        <Button key="add" type="primary" loading={loading} onClick={handleSubmit}>
          Connect
        </Button>,
      ]}
    >
      {error && (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      )}

      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
          <Input placeholder="you@example.com" />
        </Form.Item>
        <Form.Item name="displayName" label="Display Name">
          <Input placeholder="Work Account (optional)" />
        </Form.Item>
        <Form.Item name="appPassword" label="App Password" rules={[{ required: true }]}>
          <Input.Password placeholder="App password from your email provider" />
        </Form.Item>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Form.Item name="imapHost" label="IMAP Host" rules={[{ required: true }]}>
            <Input placeholder="imap.gmail.com" />
          </Form.Item>
          <Form.Item name="imapPort" label="IMAP Port" rules={[{ required: true }]}>
            <Input placeholder="993" type="number" />
          </Form.Item>
        </div>
        <Form.Item name="imapSecure" label="IMAP SSL" valuePropName="checked" initialValue={true}>
          <Switch />
        </Form.Item>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Form.Item name="smtpHost" label="SMTP Host" rules={[{ required: true }]}>
            <Input placeholder="smtp.gmail.com" />
          </Form.Item>
          <Form.Item name="smtpPort" label="SMTP Port" rules={[{ required: true }]}>
            <Input placeholder="587" type="number" />
          </Form.Item>
        </div>
        <Form.Item name="smtpSecure" label="SMTP SSL" valuePropName="checked" initialValue={false}>
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}

// ─── Profiles Page ────────────────────────────────────────────────────────────

export default function Profiles() {
  const dispatch = useAppDispatch();
  const { profiles, loading, error, syncingId, updatingFallbackId } = useAppSelector(
    (s) => s.profiles
  );
  const [showAddImap, setShowAddImap] = useState(false);

  const handleConnectGmail = async () => {
    const result = await dispatch(connectGmail());
    if (connectGmail.fulfilled.match(result)) {
      window.location.href = result.payload;
    } else {
      message.error(result.payload as string ?? 'Failed to initiate Gmail OAuth');
    }
  };

  const activeProfiles   = profiles.filter((p) => p.status === 'active');
  const inactiveProfiles = profiles.filter((p) => p.status === 'inactive');

  return (
    <div style={{ padding: 24, background: BG, minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <Typography.Title level={4} style={{ color: TEXT_PRIMARY, margin: 0 }}>
            Connected Accounts
          </Typography.Title>
          <Typography.Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>
            Manage your email profiles and fallback chains
          </Typography.Text>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            icon={<PlusOutlined />}
            onClick={() => setShowAddImap(true)}
            style={{ borderColor: BORDER, color: TEXT_PRIMARY, background: 'transparent' }}
          >
            Add IMAP
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleConnectGmail}
          >
            Connect Gmail
          </Button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      )}

      {/* Loading */}
      {loading && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
          <Spin />
        </div>
      )}

      {/* Active profiles */}
      {!loading && activeProfiles.length === 0 && (
        <Empty
          description={<span style={{ color: TEXT_SECONDARY }}>No active profiles — connect an account to get started</span>}
          style={{ marginTop: 60 }}
        />
      )}

      {activeProfiles.map((profile) => (
        <ProfileCard
          key={profile.id}
          profile={profile}
          allProfiles={profiles}
          isSyncing={syncingId === profile.id}
          isUpdatingFallback={updatingFallbackId === profile.id}
        />
      ))}

      {/* Inactive profiles */}
      {inactiveProfiles.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <Typography.Text style={{ fontSize: 12, color: TEXT_SECONDARY, display: 'block', marginBottom: 8 }}>
            INACTIVE
          </Typography.Text>
          {inactiveProfiles.map((profile) => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              allProfiles={profiles}
              isSyncing={false}
              isUpdatingFallback={false}
            />
          ))}
        </div>
      )}

      <AddImapModal open={showAddImap} onClose={() => setShowAddImap(false)} />
    </div>
  );
}