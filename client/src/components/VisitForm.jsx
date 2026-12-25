import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sendRequest } from '../api.js';
import { findChanges } from '../forms.js';
import {
  cleanMoney,
  getClinicToday,
  isValidDate,
  isValidMoney,
  OLDEST_DATE,
} from '../validation.js';
import { Dialog, DialogActions } from './Dialog.jsx';
import { Field } from './Field.jsx';

// Returns a translation key for each wrong field, e.g. { cost: 'invalidMoney' }.
function findErrors(values) {
  const errors = {};

  if (!values.visit_date) errors.visit_date = 'requiredField';
  else if (!isValidDate(values.visit_date)) errors.visit_date = 'invalidDate';

  if (!values.treatment.trim()) errors.treatment = 'requiredField';

  if (!values.cost.trim()) errors.cost = 'requiredField';
  else if (!isValidMoney(values.cost)) errors.cost = 'invalidMoney';

  return errors;
}

// What the form shows before the user types. The names are the ones the API uses.
function getStartValues(visit, preparedValues) {
  if (!visit) return { visit_date: getClinicToday(), treatment: '', cost: '', ...preparedValues };
  return { visit_date: visit.visit_date, treatment: visit.treatment, cost: visit.cost };
}

// Edits the given visit, or adds a new one to the patient if there is no visit.
// The assistant page also gives preparedValues, what a new visit starts with, and patient, whose name
// is shown in the form. The patient page needs neither.
// onSaved receives the saved visit from the API.
export function VisitForm({
  patientId,
  visit,
  patient,
  preparedValues,
  onSaved,
  onClose,
  onSessionExpired,
}) {
  const { t } = useTranslation();
  const startValues = getStartValues(visit, preparedValues);
  const [values, setValues] = useState(startValues);
  const [errors, setErrors] = useState({}); // one for each wrong field, shown under it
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

    const newErrors = findErrors(values);
    setErrors(newErrors);
    setFormError('');

    // Moves the cursor to the first wrong field, and sends nothing.
    const [firstWrongField] = Object.keys(newErrors);
    if (firstWrongField) return form.elements[firstWrongField].focus();

    const newValues = { ...values, cost: cleanMoney(values.cost) };
    const changes = findChanges(startValues, newValues);
    const dialog = form.closest('dialog');
    if (visit && Object.keys(changes).length === 0) return dialog.close(); // nothing to save

    setIsSending(true);
    try {
      const data = visit
        ? await sendRequest('PATCH', `/visits/${visit.id}`, changes)
        : await sendRequest('POST', `/patients/${patientId}/visits`, newValues);
      onSaved(data.visit);
      dialog.close(); // this also runs onClose
    } catch (error) {
      if (error.status === 401) return onSessionExpired();
      const notFoundKey = visit ? 'visitNotFound' : 'patientNotFound';
      setFormError(error.status === 404 ? notFoundKey : 'serverError');
      setIsSending(false);
    }
  }

  return (
    <Dialog title={t(visit ? 'editVisit' : 'addVisit')} onClose={onClose}>
      {/* noValidate turns off the browser's own messages, so ours are shown instead */}
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <p className="alert" role="alert">
            {t(formError)}
          </p>
        )}

        {patient && (
          <p className="dialog__patient">
            {t('patientWithFile', { name: patient.full_name, fileNumber: patient.file_number })}
          </p>
        )}

        {/* min and max: the other days cannot be chosen in the browser's calendar */}
        <Field
          label={t('date')}
          name="visit_date"
          type="date"
          min={OLDEST_DATE}
          max={getClinicToday()}
          value={values.visit_date}
          onChange={handleChange}
          error={errors.visit_date}
        />
        {/* maxLength: the limit of the API */}
        <Field
          label={t('treatment')}
          name="treatment"
          isMultiline
          rows={3}
          maxLength={1000}
          value={values.treatment}
          onChange={handleChange}
          error={errors.treatment}
        />
        {/* Not type="number", because it refuses Arabic digits.
            inputMode opens the number keyboard on a phone. */}
        <Field
          label={t('costJod')}
          name="cost"
          inputMode="decimal"
          dir="ltr"
          placeholder="0.000"
          autoComplete="off"
          value={values.cost}
          onChange={handleChange}
          error={errors.cost}
        />

        <DialogActions>
          {/* disabled while sending, so a double press does not add two visits */}
          <button className="btn btn--primary" type="submit" disabled={isSending}>
            {t('save')}
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
