export interface GenericFormField {
  name: string;
  type: string;
  placeholder: string;
  label?: string;
  rows?: number;
  fieldType: 'input' | 'textarea' | 'list' | 'multiselect';
  listName?: string;
  options?: { label: string; value: number }[];
  lg: boolean;
}

export function buildGenericFormField(data: Partial<GenericFormField> & { name: string }): GenericFormField {
  return {
    type: 'text',
    placeholder: '',
    fieldType: 'input',
    lg: true,
    ...data,
  };
}
