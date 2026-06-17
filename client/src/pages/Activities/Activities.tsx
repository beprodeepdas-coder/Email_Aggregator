// src/pages/Activities.tsx

import { useEffect, useState } from 'react';
import { Typography, Tag, Collapse, Timeline, Spin, Empty, Badge } from 'antd';
import {
  SyncOutlined,
  SendOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import { useAppDispatch, useAppSelector } from '../../store';
import { fetchActivities, Activity, ActivityEvent } from '../../store/activitySlice';

const POLL_INTERVAL_MS = 5000;

const BG       = '#0f172a';
const CARD_BG  = '#1e293b';
const BORDER   = '#334155';
const TEXT_PRIMARY   = '#f1f5f9';
const TEXT_SECONDARY = '#64748b';

// ─── Status helpers ───────────────────────────────────────────────────────────

function statusColor(status: Activity['status']): string {
  switch (status) {
    case 'completed':  return 'success';
    case 'failed':     return 'error';
    case 'in_progress': return 'processing';
    case 'queued':     return 'default';
    default:           return 'default';
  }
}

function statusIcon(status: Activity['status']) {
  switch (status) {
    case 'completed':   return <CheckCircleOutlined style={{ color: '#22c55e' }} />;
    case 'failed':      return <CloseCircleOutlined style={{ color: '#ef4444' }} />;
    case 'in_progress': return <LoadingOutlined style={{ color: '#6366f1' }} />;
    case 'queued':      return <ClockCircleOutlined style={{ color: '#64748b' }} />;
    default:            return null;
  }
}

function typeIcon(type: Activity['type']) {
  return type === 'sync'
    ? <SyncOutlined style={{ color: '#6366f1', fontSize: 14 }} />
    : <SendOutlined style={{ color: '#0ea5e9', fontSize: 14 }} />;
}

function formatDuration(startedAt: string, endedAt?: string): string {
  const start = new Date(startedAt).getTime();
  const end   = endedAt ? new Date(endedAt).getTime() : Date.now();
  const ms    = end - start;
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  const now  = new Date();
  const isToday = date.toDateString() === now.toDateString();
  if (isToday) return `Today ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// ─── Event Timeline ───────────────────────────────────────────────────────────

function EventTimeline({ events }: { events: ActivityEvent[] }) {
  if (!events || events.length === 0) return null;

  const items = events.map((ev, i) => ({
    key:   i,
    color: ev.error ? 'red' : ev.state === 'completed' || ev.state === 'sent' ? 'green' : 'blue',
    children: (
      <div>
        <Typography.Text style={{ fontSize: 12, color: TEXT_PRIMARY, fontWeight: 500 }}>
          {ev.state}
        </Typography.Text>
        <Typography.Text style={{ fontSize: 11, color: TEXT_SECONDARY, marginLeft: 8 }}>
          {formatTime(ev.ts)}
        </Typography.Text>
        {ev.error && (
          <div style={{ marginTop: 2 }}>
            <Typography.Text style={{ fontSize: 11, color: '#ef4444' }}>
              {ev.error}
            </Typography.Text>
          </div>
        )}
        {ev.messageId && (
          <div style={{ marginTop: 2 }}>
            <Typography.Text style={{ fontSize: 11, color: TEXT_SECONDARY }}>
              msg: {ev.messageId}
            </Typography.Text>
          </div>
        )}
      </div>
    ),
  }));

  return (
    <div style={{ padding: '12px 16px', background: '#0f172a', borderRadius: 6 }}>
      <Timeline items={items} />
    </div>
  );
}

// ─── Activity Card ────────────────────────────────────────────────────────────

function ActivityCard({ activity }: { activity: Activity }) {
  const isActive = activity.status === 'in_progress' || activity.status === 'queued';

  const header = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}>
      {typeIcon(activity.type)}

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Typography.Text style={{ fontSize: 13, color: TEXT_PRIMARY, fontWeight: 500 }}>
            {activity.type === 'sync' ? 'Sync' : 'Send'}
          </Typography.Text>

          <Badge status={statusColor(activity.status) as any} />
          <Tag
            color={statusColor(activity.status)}
            style={{ fontSize: 11, padding: '0 6px', margin: 0 }}
          >
            {activity.status.replace('_', ' ')}
          </Tag>

          {isActive && <SyncOutlined spin style={{ color: '#6366f1', fontSize: 11 }} />}
        </div>

        <div style={{ display: 'flex', gap: 16, marginTop: 2, flexWrap: 'wrap' }}>
          <Typography.Text style={{ fontSize: 11, color: TEXT_SECONDARY }}>
            {formatDate(activity.startedAt)}
          </Typography.Text>
          <Typography.Text style={{ fontSize: 11, color: TEXT_SECONDARY }}>
            {formatDuration(activity.startedAt, activity.endedAt)}
          </Typography.Text>
          {activity.type === 'sync' && activity.status === 'completed' && (
            <Typography.Text style={{ fontSize: 11, color: '#22c55e' }}>
              {activity.summary.succeeded} synced
              {activity.summary.failed > 0 && (
                <span style={{ color: '#ef4444' }}> · {activity.summary.failed} failed</span>
              )}
            </Typography.Text>
          )}
        </div>
      </div>

      {statusIcon(activity.status)}
    </div>
  );

  return (
    <div style={{
      background:   CARD_BG,
      border:       `1px solid ${activity.status === 'failed' ? '#7f1d1d' : BORDER}`,
      borderRadius: 8,
      marginBottom: 8,
      overflow:     'hidden',
    }}>
      <Collapse
        ghost
        items={[{
          key:    activity._id,
          label:  header,
          children: <EventTimeline events={activity.events} />,
        }]}
        style={{ background: 'transparent' }}
      />
    </div>
  );
}

// ─── Activities Page ──────────────────────────────────────────────────────────

export default function Activities() {
  const dispatch   = useAppDispatch();
  const { activities, loading, error } = useAppSelector((s) => s.activities);
  const [tick, setTick] = useState(0);

  // Initial fetch
  useEffect(() => {
    dispatch(fetchActivities());
  }, []);

  // Polling every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      dispatch(fetchActivities());
      setTick((t) => t + 1);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ padding: 24, background: BG, minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <Typography.Title level={4} style={{ color: TEXT_PRIMARY, margin: 0 }}>
            Activity
          </Typography.Title>
          <Typography.Text style={{ fontSize: 12, color: TEXT_SECONDARY }}>
            Sync and send job history — refreshes every 5s
          </Typography.Text>
        </div>
        {loading && <Spin size="small" />}
      </div>

      {/* Error */}
      {error && (
        <div style={{ marginBottom: 16, padding: '10px 14px', background: '#1c0a0a', border: '1px solid #7f1d1d', borderRadius: 6 }}>
          <Typography.Text style={{ color: '#ef4444', fontSize: 13 }}>{error}</Typography.Text>
        </div>
      )}

      {/* List */}
      {!loading && activities.length === 0 ? (
        <Empty
          description={<span style={{ color: TEXT_SECONDARY }}>No activity yet — try syncing or sending</span>}
          style={{ marginTop: 80 }}
        />
      ) : (
        <div>
          {activities.map((activity) => (
            <ActivityCard key={activity._id} activity={activity} />
          ))}
        </div>
      )}
    </div>
  );
}