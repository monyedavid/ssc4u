import { FC, Fragment, useCallback, useMemo, type ChangeEvent } from 'react';
import { FormGroup, ListFormGroup, TextAreaFormGroup, MultiSelectFormGroup } from '../FormGroup/FormGroup';
import { GenericFormField } from '../../types/genericFormField';
import { GenericErrors } from '../../types/error';
import { Errors } from '../Errors/Errors';
const NOOP = () => {};
const NOOP_IDX = (_: number) => {};

export interface GenericFormProps {
  fields: GenericFormField[];
  disabled: boolean;
  formObject: Record<string, string | number[] | null>;
  submitButtonText: string;
  errors: GenericErrors;
  onChange: (name: string, value: string | number[]) => void;
  onSubmit: (ev: React.FormEvent) => void;
  onAddItemToList?: (name: string) => void;
  onRemoveListItem?: (name: string, index: number) => void;
  submitDisabled?: boolean;
}

function getStringValue(formObject: GenericFormProps['formObject'], fieldName: string): string {
  const value = formObject[fieldName];
  return typeof value === 'string' ? value : '';
}

function getNumberArrayValue(formObject: GenericFormProps['formObject'], fieldName: string): number[] {
  const value = formObject[fieldName];
  return Array.isArray(value) ? value : [];
}

function getStringArrayValue(formObject: GenericFormProps['formObject'], fieldName: string): string[] {
  const value = formObject[fieldName];
  if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
    return value as unknown as string[];
  }
  return [];
}




/**
 * Renders the appropriate form field component based on field type.
 *
 * @param field - Field configuration object
 * @param formObject - Current form values
 * @param disabled - Whether the form is disabled
 * @param onChange - Change handler for field values
 * @param onAddItemToList - Optional handler for adding list items
 * @param onRemoveListItem - Optional handler for removing list items
 * @returns The rendered form field component
 */
function renderFormField(
  field: GenericFormField,
  formObject: GenericFormProps['formObject'],
  disabled: boolean,
  textHandlers: Record<string, (ev: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void>,
  multiHandlers: Record<string, (ids: number[]) => void>,
  listEnterHandlers: Record<string, () => void>,
  listRemoveHandlers: Record<string, (index: number) => void>
): JSX.Element {
  switch (field.fieldType) {
    case 'input':
      return (
        <FormGroup
          disabled={disabled}
          type={field.type}
          placeholder={field.placeholder}
          value={getStringValue(formObject, field.name)}
          onChange={textHandlers[field.name]}
          lg={field.lg}
        />
      );

    case 'textarea':
      return (
        <TextAreaFormGroup
          disabled={disabled}
          placeholder={field.placeholder}
          value={getStringValue(formObject, field.name)}
          rows={field.rows ?? 4}
          onChange={textHandlers[field.name]}
          lg={field.lg}
        />
      );

    case 'multiselect':
      return (
        <MultiSelectFormGroup
          disabled={disabled}
          placeholder={field.placeholder}
          selectedIds={getNumberArrayValue(formObject, field.name)}
          options={field.options ?? []}
          onChange={multiHandlers[field.name]}
          lg={field.lg}
        />
      );

    case 'list':
      return (
        <ListFormGroup
          disabled={disabled}
          type={field.type}
          placeholder={field.placeholder}
          value={getStringValue(formObject, field.name)}
          onChange={textHandlers[field.name]}
          listValue={field.listName ? getStringArrayValue(formObject, field.listName) : []}
          onEnter={field.listName ? (listEnterHandlers[field.listName] ?? NOOP) : NOOP}
          onRemoveItem={field.listName ? (listRemoveHandlers[field.listName] ?? NOOP_IDX) : NOOP_IDX}
          lg={field.lg}
        />
      );
  }
}

export const GenericForm: FC<GenericFormProps> = ({
  fields,
  disabled,
  formObject,
  submitButtonText,
  errors,
  onChange,
  onSubmit,
  onAddItemToList,
  onRemoveListItem,
  submitDisabled,
}) => {
  const makeTextChange = useCallback(
    (name: string) =>
      (ev: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const value = (ev.target as HTMLInputElement | HTMLTextAreaElement).value;
        onChange(name, value);
      },
    [onChange],
  );

  const makeMultiSelectChange = useCallback(
    (name: string) => (ids: number[]) => onChange(name, ids),
    [onChange],
  );

  const makeListEnterCb = useCallback(
    (listName?: string) => () => {
      if (onAddItemToList && listName) {
        onAddItemToList(listName);
      }
    },
    [onAddItemToList],
  );

  const makeListRemoveCb = useCallback(
    (listName?: string) => (index: number) => {
      if (onRemoveListItem && listName) {
        onRemoveListItem(listName, index);
      }
    },
    [onRemoveListItem],
  );

  const textHandlers = useMemo(() => {
    const map: Record<string, (ev: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void> = {};
    for (const f of fields) {
      if (f.fieldType === 'input' || f.fieldType === 'textarea' || f.fieldType === 'list') {
        map[f.name] = makeTextChange(f.name);
      }
    }
    return map;
  }, [fields, makeTextChange]);

  const multiHandlers = useMemo(() => {
    const map: Record<string, (ids: number[]) => void> = {};
    for (const f of fields) {
      if (f.fieldType === 'multiselect') {
        map[f.name] = makeMultiSelectChange(f.name);
      }
    }
    return map;
  }, [fields, makeMultiSelectChange]);

  const listEnterHandlers = useMemo(() => {
    const map: Record<string, () => void> = {};
    for (const f of fields) {
      if (f.fieldType === 'list' && f.listName) {
        map[f.listName] = makeListEnterCb(f.listName);
      }
    }
    return map;
  }, [fields, makeListEnterCb]);

  const listRemoveHandlers = useMemo(() => {
    const map: Record<string, (index: number) => void> = {};
    for (const f of fields) {
      if (f.fieldType === 'list' && f.listName) {
        map[f.listName] = makeListRemoveCb(f.listName);
      }
    }
    return map;
  }, [fields, makeListRemoveCb]);

  return (
    <Fragment>
      <Errors errors={errors} />

      <form onSubmit={onSubmit}>
        <fieldset>
          {fields.map((field) => (
            <Fragment key={field.name}>
              {field.label && (
                <div style={{ margin: '0 0 6px 2px', fontWeight: 500 }}>
                  {field.label}
                </div>
              )}
              {renderFormField(
                field,
                formObject,
                disabled,
                textHandlers,
                multiHandlers,
                listEnterHandlers,
                listRemoveHandlers
              )}
            </Fragment>
          ))}
          <button
            className='btn btn-lg btn-primary pull-xs-right'
            disabled={submitDisabled}
          >
            {submitButtonText}
          </button>
        </fieldset>
      </form>
    </Fragment>
  );
};
