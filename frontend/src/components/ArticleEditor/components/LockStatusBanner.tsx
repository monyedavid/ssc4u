import React from 'react';

interface LockStatusBannerProps {
  message: string | null | undefined;
  disabled: boolean;
  onForceUnlock?: () => void;
}

export function LockStatusBanner({ message, disabled, onForceUnlock }: LockStatusBannerProps) {
  if (!message) return null;

  return (
    <div
      className='alert alert-warning'
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <span style={{ marginRight: '12px' }}>{message}</span>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          whiteSpace: 'nowrap',
        }}
      >
        {disabled && onForceUnlock && (
          <button
            type='button'
            className='btn btn-sm btn-outline-danger'
            style={{ marginLeft: '7px' }}
            onClick={onForceUnlock}
          >
            Force unlock
          </button>
        )}
      </div>
    </div>
  );
}
