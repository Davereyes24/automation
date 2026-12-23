import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { SchemaField } from './types';

interface DynamicBriefFormProps {
  schema: SchemaField[];
  values: Record<string, string | string[]>;
  onChange: (values: Record<string, string | string[]>) => void;
  disabled?: boolean;
}

export function DynamicBriefForm({ schema, values, onChange, disabled }: DynamicBriefFormProps) {
  const handleChange = (fieldId: string | number, value: string | string[]) => {
    onChange({ ...values, [String(fieldId)]: value });
  };

  const shouldShowField = (field: SchemaField): boolean => {
    if (!field.conditional) return true;
    const conditionalValue = values[String(field.conditional.field)];
    
    // Handle multi-select "includes" condition
    if (field.conditional.includes) {
      if (Array.isArray(conditionalValue)) {
        return conditionalValue.includes(field.conditional.includes);
      }
      return conditionalValue === field.conditional.includes;
    }
    
    // Handle single-select "value" condition
    return conditionalValue === field.conditional.value;
  };

  return (
    <div className="space-y-6">
      {schema.map((field) => {
        if (!shouldShowField(field)) return null;

        // Section header
        if (field.type === 'section') {
          return (
            <div key={`section-${field.id}`} className="pt-4 first:pt-0">
              <h4 className="font-semibold text-base">{field.title}</h4>
              {field.description && (
                <p className="text-sm text-muted-foreground mt-1">{field.description}</p>
              )}
            </div>
          );
        }

        const fieldId = String(field.id);
        const currentValue = values[fieldId] || '';

        return (
          <div key={fieldId} className="space-y-2">
            <Label htmlFor={fieldId}>
              {field.question}
              {field.required && <span className="text-destructive ml-1">*</span>}
            </Label>
            {field.description && (
              <p className="text-xs text-muted-foreground">{field.description}</p>
            )}

            {/* Short Text */}
            {field.field_type === 'short_text' && (
              <Input
                id={fieldId}
                value={currentValue as string}
                onChange={(e) => handleChange(fieldId, e.target.value)}
                disabled={disabled}
                placeholder="Type your answer..."
              />
            )}

            {/* Long Text */}
            {field.field_type === 'long_text' && (
              <Textarea
                id={fieldId}
                value={currentValue as string}
                onChange={(e) => handleChange(fieldId, e.target.value)}
                disabled={disabled}
                placeholder="Type your answer..."
                className="min-h-[80px]"
              />
            )}

            {/* Long Text XL */}
            {field.field_type === 'long_text_xl' && (
              <Textarea
                id={fieldId}
                value={currentValue as string}
                onChange={(e) => handleChange(fieldId, e.target.value)}
                disabled={disabled}
                placeholder="Type your answer..."
                className="min-h-[150px]"
              />
            )}

            {/* Single Select (Dropdown) */}
            {field.field_type === 'single_select' && field.options && (
              <Select
                value={currentValue as string}
                onValueChange={(value) => handleChange(fieldId, value)}
                disabled={disabled}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Select an option..." />
                </SelectTrigger>
                <SelectContent className="bg-background z-50">
                  {field.options.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Multi Select (Checkboxes) */}
            {field.field_type === 'multi_select' && field.options && (
              <div className="space-y-2">
                {field.options.map((option) => {
                  const selectedValues = Array.isArray(currentValue) ? currentValue : [];
                  return (
                    <div key={option} className="flex items-center gap-2">
                      <Checkbox
                        id={`${fieldId}-${option}`}
                        checked={selectedValues.includes(option)}
                        onCheckedChange={(checked) => {
                          const newValues = checked
                            ? [...selectedValues, option]
                            : selectedValues.filter((v) => v !== option);
                          handleChange(fieldId, newValues);
                        }}
                        disabled={disabled}
                      />
                      <Label htmlFor={`${fieldId}-${option}`} className="font-normal cursor-pointer">
                        {option}
                      </Label>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Radio */}
            {field.field_type === 'radio' && field.options && (
              <RadioGroup
                value={currentValue as string}
                onValueChange={(value) => handleChange(fieldId, value)}
                disabled={disabled}
              >
                {field.options.map((option) => (
                  <div key={option} className="flex items-center gap-2">
                    <RadioGroupItem value={option} id={`${fieldId}-${option}`} />
                    <Label htmlFor={`${fieldId}-${option}`} className="font-normal cursor-pointer">
                      {option}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            )}

            {/* Checkbox (single) */}
            {field.field_type === 'checkbox' && (
              <div className="flex items-center gap-2">
                <Checkbox
                  id={fieldId}
                  checked={currentValue === 'true'}
                  onCheckedChange={(checked) => handleChange(fieldId, checked ? 'true' : 'false')}
                  disabled={disabled}
                />
                <Label htmlFor={fieldId} className="font-normal cursor-pointer">
                  {field.question}
                </Label>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface ReadOnlyBriefProps {
  schema: SchemaField[];
  values: Record<string, string | string[]>;
}

export function ReadOnlyBrief({ schema, values }: ReadOnlyBriefProps) {
  return (
    <div className="space-y-4">
      {schema.map((field) => {
        // Section header
        if (field.type === 'section') {
          return (
            <div key={`section-${field.id}`} className="pt-2 first:pt-0">
              <h4 className="font-semibold text-sm">{field.title}</h4>
            </div>
          );
        }

        const fieldId = String(field.id);
        const value = values[fieldId];
        
        // Skip conditional fields that weren't shown
        if (field.conditional) {
          const conditionalValue = values[String(field.conditional.field)];
          if (field.conditional.includes) {
            const matches = Array.isArray(conditionalValue) 
              ? conditionalValue.includes(field.conditional.includes)
              : conditionalValue === field.conditional.includes;
            if (!matches) return null;
          } else if (conditionalValue !== field.conditional.value) {
            return null;
          }
        }

        // Skip empty values
        if (!value || (Array.isArray(value) && value.length === 0)) return null;

        return (
          <div key={fieldId}>
            <Label className="text-muted-foreground text-xs">{field.question}</Label>
            <p className="text-sm mt-0.5">
              {Array.isArray(value) ? value.join(', ') : value}
            </p>
          </div>
        );
      })}
    </div>
  );
}
