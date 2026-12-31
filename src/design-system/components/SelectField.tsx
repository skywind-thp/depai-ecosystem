import React, { useId } from 'react';

export interface SelectFieldProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  id?: string;
  hint?: string;
  error?: string;
}

export const SelectField: React.FC<SelectFieldProps> = ({ label, id, hint, error, className = '', children, ...props }) => {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="ds-field">
      <label className="ds-field__label" htmlFor={fieldId}>{label}</label>
      <select
        {...props}
        id={fieldId}
        className={['ds-field__control', className].filter(Boolean).join(' ')}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={describedBy ?? props['aria-describedby']}
      >
        {children}
      </select>
      {hint && <p id={hintId} className="ds-field__hint">{hint}</p>}
      {error && <p id={errorId} className="ds-field__error">{error}</p>}
    </div>
  );
};
