export interface SchemaField {
  id: string | number;
  type?: 'section';
  title?: string;
  question?: string;
  description?: string;
  field_type?: 'short_text' | 'long_text' | 'long_text_xl' | 'single_select' | 'multi_select' | 'checkbox' | 'radio';
  options?: string[];
  conditional?: {
    field: string | number;
    value?: string;
    includes?: string; // For multi-select conditions
  };
  required?: boolean;
}

export interface BriefSchema {
  id: string;
  form_type: 'founder' | 'doer';
  schema: SchemaField[];
}
