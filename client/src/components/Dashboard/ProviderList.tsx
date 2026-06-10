import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../../store';
import styles from '../../styles/ProviderList.module.css';
import { fetchProfiles, syncProfile } from 'store/profileSlice';

interface Props {
  selectedProfileId: string | null;
  onSelectProfile: (id: string) => void;
}

export default function ProviderList({ selectedProfileId, onSelectProfile }: Props) {
  const dispatch   = useDispatch<AppDispatch>();
  const { profiles, loading } = useSelector((s: RootState) => s.profiles);

  useEffect(() => {
    dispatch(fetchProfiles());
  }, [dispatch]);

  const handleSync = (e: React.MouseEvent, profileId: string) => {
    e.stopPropagation();
    dispatch(syncProfile(profileId));
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <span>Providers</span>
        <a href={`${import.meta.env.VITE_APP_API_URL}/auth/google`} className={styles.addBtn}>
          + Add
        </a>
      </div>

      {loading && <p className={styles.hint}>Loading...</p>}

      {profiles.map(profile => (
        <div
          key={profile._id}
          className={`${styles.item} ${selectedProfileId === profile._id ? styles.active : ''}`}
          onClick={() => onSelectProfile(profile._id)}
        >
          <div className={styles.avatar}>
            {profile.email[0].toUpperCase()}
          </div>
          <div className={styles.info}>
            <p className={styles.email}>{profile.email}</p>
            <span className={`${styles.status} ${styles[profile.status]}`}>
              {profile.status}
            </span>
          </div>
          <button
            className={styles.syncBtn}
            onClick={(e) => handleSync(e, profile._id)}
            title="Sync"
          >
            ↻
          </button>
        </div>
      ))}

      {!loading && profiles.length === 0 && (
        <p className={styles.hint}>No providers connected.</p>
      )}
    </div>
  );
}