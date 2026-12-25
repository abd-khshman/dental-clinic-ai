import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sendRequest } from '../api.js';
import { findChanges } from '../forms.js';
import {
  cleanMoney,
  getClinicToday,
  isRefundTooLarge,
  isValidDate,
  isValidMoney,
  isZeroMoney,
  OLDEST_DATE,
} from '../validation.js';
import { Dialog, DialogActions } from './Dialog.jsx';
import { Field } from './Field.jsx';
import './PaymentForm.css';

// Returns a translation key for each wrong field, e.g. { amount: 'zeroMoney' }.
function findErrors(values) {
  const errors = {};

  if (!values.amount.trim()) errors.amount = 'requiredField';
  else if (!isValidMoney(values.amount)) errors.amount = 'invalidMoney';
  else if (isZeroMoney(values.amount)) errors.amount = 'zeroMoney';

  if (!values.payment_date) errors.payment_date = 'requiredField';
  else if (!isValidDate(values.payment_date)) errors.payment_date = 'invalidDate';

  return errors;
}

// What the form shows before the user types. The names are the ones the API uses.
function getStartValues(payment, preparedValues) {
  if (!payment) {
    return {
      type: 'payment',
      amount: '',
      payment_date: getClinicToday(),
      ...preparedValues,
      note: preparedValues?.note ?? '', // an input needs text, so null becomes ''
    };
  }
  return {
    type: payment.type,
    amount: payment.amount,
    payment_date: payment.payment_date,
    note: payment.note ?? '',
  };
}

// Edits the given payment or refund, or adds a new one to the patient if there is none.
// totals is the answer of GET /patients/:id/balance, used only for the refund warning.
// The assistant page also gives preparedValues, what a new payment starts with, and patient, whose
// name is shown in the form. The patient page needs neither.
// onSaved receives the saved payment from the API.
export function PaymentForm({
  patientId,
  payment,
  totals,
  patient,
  preparedValues,
  onSaved,
  onClose,
  onSessionExpired,
}) {
  const { t } = useTranslation();
  const startValues = getStartValues(payment, preparedValues);
  const [values, setValues] = useState(startValues);
  const [errors, setErrors] = useState({}); // one for each wrong field, shown under it
  const [formError, setFormError] = useState(''); // a problem with the whole form, shown above it
  const [isSending, setIsSending] = useState(false);

  // Computed again on every render, so the warning follows what the user types.
  const showsRefundWarning =
    values.type === 'refund' &&
    isValidMoney(values.amount) &&
    isRefundTooLarge(cleanMoney(values.amount), totals, payment);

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

    const newValues = { ...values, amount: cleanMoney(values.amount) };
    const changes = findChanges(startValues, newValues);
    const dialog = form.closest('dialog');
    if (payment && Object.keys(changes).length === 0) return dialog.close(); // nothing to save

    setIsSending(true);
    try {
      const data = payment
        ? await sendRequest('PATCH', `/payments/${payment.id}`, changes)
        : await sendRequest('POST', `/patients/${patientId}/payments`, newValues);
      onSaved(data.payment);
      dialog.close(); // this also runs onClose
    } catch (error) {
      if (error.status === 401) return onSessionExpired();
      const notFoundKey = payment ? 'paymentNotFound' : 'patientNotFound';
      setFormError(error.status === 404 ? notFoundKey : 'serverError');
      setIsSending(false);
    }
  }

  return (
    <Dialog title={t(payment ? 'editPayment' : 'addPayment')} onClose={onClose}>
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

        {/* fieldset and legend: a group of choices, and the title of the group */}
        <fieldset className="payment-types">
          <legend className="field__label">{t('paymentType')}</legend>
          {/* The types of the API are also translation keys */}
          {['payment', 'refund'].map((type) => (
            <label className="payment-types__choice" key={type}>
              <input
                type="radio"
                name="type"
                value={type}
                checked={values.type === type}
                onChange={handleChange}
              />
              {t(type)}
            </label>
          ))}
        </fieldset>

        {/* Not type="number", because it refuses Arabic digits.
            inputMode opens the number keyboard on a phone. */}
        <Field
          label={t('amountJod')}
          name="amount"
          inputMode="decimal"
          dir="ltr"
          placeholder="0.000"
          autoComplete="off"
          value={values.amount}
          onChange={handleChange}
          error={errors.amount}
        />
        {/* Only a warning: saving still works.
            role="status": screen readers read it when it appears. */}
        <p className="refund-warning" role="status">
          {showsRefundWarning && t('largeRefund')}
        </p>

        {/* min and max: the other days cannot be chosen in the browser's calendar */}
        <Field
          label={t('date')}
          name="payment_date"
          type="date"
          min={OLDEST_DATE}
          max={getClinicToday()}
          value={values.payment_date}
          onChange={handleChange}
          error={errors.payment_date}
        />
        {/* maxLength: the limit of the API */}
        <Field
          label={t('noteOptional')}
          name="note"
          autoComplete="off"
          maxLength={1000}
          value={values.note}
          onChange={handleChange}
        />

        <DialogActions>
          {/* disabled while sending, so a double press does not add two payments */}
          <button className="btn btn--primary" type="submit" disabled={isSending}>
            {t('save')}
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
