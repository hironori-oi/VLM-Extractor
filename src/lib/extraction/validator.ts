import type { DataType, ValidationRules } from '@/types';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validate a field value based on its data type and optional rules.
 */
export function validateField(
  value: string | null,
  dataType: DataType,
  rules?: ValidationRules | null
): ValidationResult {
  const errors: string[] = [];

  // Null values pass validation (required check is handled separately)
  if (value === null || value === '') {
    return { isValid: true, errors: [] };
  }

  // Data type-specific validation
  switch (dataType) {
    case 'date': {
      const datePattern = /^\d{4}-\d{2}-\d{2}$/;
      if (!datePattern.test(value)) {
        errors.push(`Invalid date format: expected YYYY-MM-DD, got "${value}"`);
      } else {
        const parsed = new Date(value);
        if (isNaN(parsed.getTime())) {
          errors.push(`Invalid date value: "${value}"`);
        }
      }
      break;
    }

    case 'number':
    case 'amount': {
      const numValue = parseFloat(value);
      if (isNaN(numValue)) {
        errors.push(`Invalid number: "${value}"`);
      }
      break;
    }

    case 'phone': {
      const phonePattern = /^\d{2,4}-\d{3,4}-\d{3,4}$/;
      if (!phonePattern.test(value)) {
        errors.push(`Invalid phone format: expected XXX-XXXX-XXXX, got "${value}"`);
      }
      break;
    }

    case 'postal_code': {
      const postalPattern = /^\d{3}-\d{4}$/;
      if (!postalPattern.test(value)) {
        errors.push(`Invalid postal code format: expected XXX-XXXX, got "${value}"`);
      }
      break;
    }

    case 'email': {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailPattern.test(value)) {
        errors.push(`Invalid email format: "${value}"`);
      }
      break;
    }

    case 'choice': {
      if (rules?.choices && rules.choices.length > 0) {
        if (!rules.choices.includes(value)) {
          errors.push(
            `Invalid choice: "${value}". Expected one of: ${rules.choices.join(', ')}`
          );
        }
      }
      break;
    }

    case 'text':
    default:
      break;
  }

  // Custom validation rules
  if (rules) {
    if (rules.pattern) {
      try {
        const regex = new RegExp(rules.pattern);
        if (!regex.test(value)) {
          errors.push(`Value does not match pattern: ${rules.pattern}`);
        }
      } catch {
        errors.push(`Invalid validation pattern: ${rules.pattern}`);
      }
    }

    if (rules.min_length !== undefined && value.length < rules.min_length) {
      errors.push(
        `Value too short: ${value.length} chars, minimum ${rules.min_length}`
      );
    }

    if (rules.max_length !== undefined && value.length > rules.max_length) {
      errors.push(
        `Value too long: ${value.length} chars, maximum ${rules.max_length}`
      );
    }

    if (
      (dataType === 'number' || dataType === 'amount') &&
      !isNaN(parseFloat(value))
    ) {
      const numValue = parseFloat(value);
      if (rules.min !== undefined && numValue < rules.min) {
        errors.push(`Value ${numValue} is below minimum ${rules.min}`);
      }
      if (rules.max !== undefined && numValue > rules.max) {
        errors.push(`Value ${numValue} is above maximum ${rules.max}`);
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
