import React, { useEffect, useRef, useState } from 'react';


function getFormControlClass(lg: boolean): string {
  return lg ? 'form-control form-control-lg' : 'form-control';
}

export interface FormGroupProps {
  type: string;
  placeholder: string;
  disabled: boolean;
  value: string;
  lg: boolean;
  onChange: (ev: React.ChangeEvent<HTMLInputElement>) => void;
}

export function FormGroup({
  type,
  placeholder,
  disabled,
  value,
  onChange,
  lg,
}: FormGroupProps) {
  return (
    <fieldset className='form-group'>
      <input
        className={getFormControlClass(lg)}
        {...{ type, placeholder, disabled, value, onChange }}
      />
    </fieldset>
  );
}

export interface MultiSelectFormGroupProps {
  placeholder: string;
  disabled: boolean;
  selectedIds: number[];
  options: { label: string; value: number }[];
  lg: boolean;
  onChange: (ids: number[]) => void;
}

// MultiSelectFormGroup - Style constants
const DROPDOWN_STYLES = {
  GAP: 6,
  PLACEHOLDER_COLOR: '#aaa',
  NO_OPTIONS_COLOR: '#777',
  ICON_MARGIN: 4,
  DROPDOWN_MARGIN_TOP: 4,
  DROPDOWN_MAX_HEIGHT: 240,
} as const;


/**
 * Multi-select dropdown form group with checkboxes.
 * Displays selected options as removable tags and provides a dropdown for selection.
 *
 * Features:
 * - Click outside to close dropdown
 * - Remove selected options by clicking the tag
 * - Toggle options via checkboxes in dropdown
 *
 * @param placeholder - Text shown when no options selected
 * @param disabled - Whether the component is disabled
 * @param selectedIds - Array of selected option IDs
 * @param options - Available options for selection
 * @param lg - Whether to use large form-control styling
 * @param onChange - Callback when selection changes
 */
export function MultiSelectFormGroup({
  placeholder,
  disabled,
  selectedIds,
  options,
  lg,
  onChange,
}: MultiSelectFormGroupProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLFieldSetElement | null>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    if (disabled) return;

    function handleClickOutside(ev: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [disabled]);

  const toggleOpen = () => !disabled && setOpen((v) => !v);

  const removeId = (id: number) => {
    const next = selectedIds.filter((x) => x !== id);
    onChange(next);
  };

  const onToggleId = (id: number) => {
    const exists = selectedIds.includes(id);
    const next = exists ? selectedIds.filter((x) => x !== id) : [...selectedIds, id];
    onChange(next);
  };

  const handleRemoveOption = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    removeId(id);
  };

  const handleToggleOption = (e: React.ChangeEvent<HTMLInputElement>, id: number) => {
    e.stopPropagation();
    onToggleId(id);
  };

  const selectedOptions = options.filter((opt) => selectedIds.includes(opt.value));

  return (
    <fieldset
      className='form-group'
      style={{ position: 'relative' }}
      ref={containerRef}
      >
      <div
        className={getFormControlClass(lg)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: DROPDOWN_STYLES.GAP,
          flexWrap: 'wrap',
          cursor: disabled ? 'not-allowed' : 'text',
        }}
        onClick={toggleOpen}
      >
        {selectedOptions.length === 0 && (
          <span style={{ color: DROPDOWN_STYLES.PLACEHOLDER_COLOR }}>{placeholder}</span>
        )}
        {selectedOptions.map((opt) => (
          <span
            key={opt.value}
            className='tag-default tag-pill'
            onClick={(e) => handleRemoveOption(e, opt.value)}
          >
            <i className='ion-close-round' style={{ marginRight: DROPDOWN_STYLES.ICON_MARGIN }}></i>
            {opt.label}
          </span>
        ))}
      </div>

      {open && (
        <div
          className='card'
          style={{
            position: 'absolute',
            zIndex: 1000,
            marginTop: DROPDOWN_STYLES.DROPDOWN_MARGIN_TOP,
            width: '100%',
          }}
        >
          <div className='card-block' style={{ maxHeight: DROPDOWN_STYLES.DROPDOWN_MAX_HEIGHT, overflowY: 'auto' }}>
            {options.length === 0 ? (
              <div style={{ color: DROPDOWN_STYLES.NO_OPTIONS_COLOR }}>No users found</div>
            ) : (
              options.map((opt) => {
                const checked = selectedIds.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type='checkbox'
                      checked={checked}
                      onChange={(e) => handleToggleOption(e, opt.value)}
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </fieldset>
  );
}

export interface TextAreaFormGroupProps {
  placeholder: string;
  disabled: boolean;
  rows: number;
  value: string;
  lg: boolean;
  onChange: (ev: React.ChangeEvent<HTMLTextAreaElement>) => void;
}

export function TextAreaFormGroup({
  placeholder,
  disabled,
  value,
  rows,
  onChange,
  lg,
}: TextAreaFormGroupProps) {
  return (
    <fieldset className='form-group'>
      <textarea
        className={getFormControlClass(lg)}
        {...{ placeholder, disabled, value, onChange, rows }}
      ></textarea>
    </fieldset>
  );
}

export interface ListFormGroupProps {
  type: string;
  placeholder: string;
  disabled: boolean;
  value: string;
  listValue: string[];
  lg: boolean;
  onChange: (ev: React.ChangeEvent<HTMLInputElement>) => void;
  onEnter: () => void;
  onRemoveItem: (index: number) => void;
}

export function ListFormGroup({
  type,
  placeholder,
  disabled,
  value,
  listValue,
  lg,
  onChange,
  onEnter,
  onRemoveItem,
}: ListFormGroupProps) {
  return (
    <fieldset className='form-group'>
      <input
        className={getFormControlClass(lg)}
        {...{ type, placeholder, disabled, value, onChange }}
        onKeyDown={(ev) => ev.key === 'Enter' && ev.preventDefault()}
        onKeyUp={onListFieldKeyUp(onEnter)}
      />
      <div className='tag-list'>
        {listValue.map((value, index) => (
          <span key={index} className='tag-default tag-pill' onClick={() => onRemoveItem(index)}>
            <i className='ion-close-round'></i>
            {value}
          </span>
        ))}
      </div>
    </fieldset>
  );
}

export function onListFieldKeyUp(onEnter: () => void): (ev: React.KeyboardEvent) => void {
  return (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      onEnter();
    }
  };
}
