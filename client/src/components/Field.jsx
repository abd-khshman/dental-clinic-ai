import { useId } from 'react';
import { useTranslation } from 'react-i18next';

// One field of a form: a label, an input, and an error message under it.
// error is a translation key. Everything else, such as name and value, goes to the input itself.
export function Field({ label, error, isMultiline = false, ...inputProps }) {
  const { t } = useTranslation();
  const id = useId(); // connects the label and the error to the input
  const Input = isMultiline ? 'textarea' : 'input';

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <Input
        className="input"
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-error`}
        {...inputProps}
      />
      <p className="field__error" id={`${id}-error`}>
        {error && t(error)}
      </p>
    </div>
  );
}
