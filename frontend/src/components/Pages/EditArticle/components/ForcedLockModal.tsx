import React from 'react';
import styles from './ForcedLockModal.module.css';
import { MESSAGES } from '../constants';

interface ForcedLockModalProps {
  forced: { slug: string; version: number };
  forcer: string | null;
  backupSaved: boolean;
  onBackupSave: () => void;
  onContinue: () => void;
}

export function ForcedLockModal({
  forced,
  forcer,
  backupSaved,
  onBackupSave,
  onContinue,
}: ForcedLockModalProps) {
  return (
    <div className={styles.overlay}>
      <div className={styles.container}>
        <h3 className={styles.heading}>{MESSAGES.FORCE_LOCK_TITLE}</h3>
        <p className={styles.paragraph}>
          The Author{forcer ? ` '${forcer}' ` : ' '}{MESSAGES.FORCE_LOCK_MESSAGE}
        </p>
        <p className={styles.version}>Version: {forced.version}</p>

        <div className={styles.buttonContainer}>
          <button type="button" onClick={onBackupSave} className={styles.backupButton}>
            Backup
          </button>
          <button type="button" onClick={onContinue} className={styles.continueButton}>
            Continue
          </button>
        </div>

        {backupSaved && (
          <p className={styles.successMessage}>
            <strong>{MESSAGES.BACKUP_SUCCESS}</strong>{' '}
            <small>{MESSAGES.BACKUP_INSTRUCTION}</small>
          </p>
        )}
      </div>
    </div>
  );
}
