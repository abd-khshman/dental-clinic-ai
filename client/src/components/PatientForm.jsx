import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sendRequest } from '../api.js';
import { isValidPhone } from '../validation.js';
import { Dialog, DialogActions } from './Dialog.jsx';
import { Field } from './Field.jsx';

// The names are the ones the API uses.
const EMPTY_PATIENT = { file_number: '', full_name: '', phone: '', medical_notes: '' };

// Returns a translation key for each wrong field, e.g. { phone: 'invalidPhone' }.
function findErrors(values) {
  const errors = {};
  if (!values.file_number.trim()) errors.file_number = 'requiredField';
  if (!values.full_name.trim()) errors.full_name = 'requiredField';
  if (!isValidPhone(values.phone)) errors.phone = 'invalidPhone';
  return errors;
}

// What the form shows before the user types. An input needs text, so null becomes ''.
function getStartValues(patient) {
  if (!patient) return EMPTY_PATIENT;
  return {
    file_number: patient.file_number,
    full_name: patient.full_name,
    phone: patient.phone ?? '',
    medical_notes: patient.medical_notes ?? '',
  };
}

// Returns only the fields that the user changed. If someone else has just edited another field,
// their change is kept, because we do not send the old value of that field.
function findChanges(oldValues, newValues) {
  const changes = {};
  for (const name of Object.keys(newValues)) {
    if (newValues[name] !== oldValues[name]) changes[name] = newValues[name];
  }
  return changes;
}

// Edits the given patient, or adds a new one if there is no patient.
// onSaved receives the saved patient from the API.
export function PatientForm({ patient, onSaved, onClose, onSessionExpired }) {
  const { t } = useTranslation();
  const startValues = getStartValues(patient);
  const [values, setValues] = useState(startValues);
  const [errors, setErrors] = useState({}); // one wrong field, shown under it
  const [formError, setFormError] = useState(''); // a problem with the whole form, shown above it
  const [isSending, setIsSending] = useState(false);

  // One function for all the fields: the name of the input says which value to change.
  function handleChange(event) {
    const { name, value } = event.target;
    setValues({ ...values, [name]: value });
  }

  async function handleSubmit(event) {
    event.preventDefault(); // stops the browser from reloading the page
    const form = event.currentTarget;
    const fields = form.elements;

    const newErrors = findErrors(values);
    setErrors(newErrors);
    setFormError('');

    // Moves the cursor to the first wrong field, and sends nothing.
    const [firstWrongField] = Object.keys(newErrors);
    if (firstWrongField) return fields[firstWrongField].focus();

    const changes = findChanges(startValues, values);
    const dialog = form.closest('dialog');
    if (Object.keys(changes).length === 0) return dialog.close(); // nothing to save

    setIsSending(true);
    try {
      const data = patient
        ? await sendRequest('PATCH', `/patients/${patient.id}`, changes)
        : await sendRequest('POST', '/patients', values);
      onSaved(data.patient);
      dialog.close(); // this also runs onClose
    } catch (error) {
      if (error.status === 401) return onSessionExpired();
      if (error.status === 409) {
        setErrors({ file_number: 'usedFileNumber' });
        fields.file_number.focus();
      } else {
        setFormError(error.status === 404 ? 'patientNotFound' : 'serverError');
      }
      setIsSending(false);
    }
  }

  return (
    <Dialog title={t(patient ? 'editPatientTitle' : 'addPatient')} onClose={onClose}>
      {/* noValidate turns off the browser's own messages, so ours are shown instead */}
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <p className="alert" role="alert">
            {t(formError)}
          </p>
        )}

        {/* maxLength: the limits of the API */}
        <Field
          label={t('fileNumber')}
          name="file_number"
          autoComplete="off"
          maxLength={50}
          value={values.file_number}
          onChange={handleChange}
          error={errors.file_number}
        />
        <Field
          label={t('fullName')}
          name="full_name"
          autoComplete="off"
          maxLength={200}
          value={values.full_name}
          onChange={handleChange}
          error={errors.full_name}
        />
        <Field
          label={t('phoneOptional')}
          name="phone"
          type="tel"
          dir="ltr"
          placeholder="07XXXXXXXX"
          autoComplete="off"
          value={values.phone}
          onChange={handleChange}
          error={errors.phone}
        />
        <Field
          label={t('medicalNotesOptional')}
          name="medical_notes"
          isMultiline
          rows={3}
          maxLength={5000}
          value={values.medical_notes}
          onChange={handleChange}
        />

        <DialogActions>
          {/* disabled while sending, so a double press does not add two patients */}
          <button className="btn btn--primary" type="submit" disabled={isSending}>
            {t('save')}
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
