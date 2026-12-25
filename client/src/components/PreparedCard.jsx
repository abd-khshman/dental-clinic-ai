import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { sendRequest } from '../api.js';
import { formatDate, formatMoney } from '../format.js';
import { PaymentForm } from './PaymentForm.jsx';
import { VisitForm } from './VisitForm.jsx';
import './PreparedCard.css';

// A visit or payment that the assistant prepared. Nothing is saved until the user presses "Save"
// in the form, which is the same form as on the patient page.
// result is the result of the tool: { saved, patient, visit } or { saved, patient, payment }.
// isReplaced: a newer card corrects this one, so this one cannot be saved any more.
// onSaved receives the saved visit or payment from the API.
export function PreparedCard({ result, isReplaced, onSaved, onSessionExpired }) {
  const { t, i18n } = useTranslation();
  const { saved, patient, visit, payment } = result;
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [totals, setTotals] = useState(null); // for the refund warning in the payment form
  const [isLoading, setIsLoading] = useState(false);
  const [errorKey, setErrorKey] = useState('');

  async function openForm() {
    if (visit) return setIsFormOpen(true);

    setIsLoading(true);
    setErrorKey('');
    try {
      setTotals(await sendRequest('GET', `/patients/${patient.id}/balance`));
      setIsFormOpen(true);
    } catch (error) {
      if (error.status === 401) return onSessionExpired();
      setErrorKey(error.status === 404 ? 'patientNotFound' : 'serverError');
    } finally {
      setIsLoading(false);
    }
  }

  // Both forms need these.
  const formProps = {
    patientId: patient.id,
    patient,
    onSaved,
    onClose: () => setIsFormOpen(false),
    onSessionExpired,
  };

  return (
    <div className="prepared">
      <p className="prepared__top">
        {/* The payment types are also translation keys */}
        <strong>{t(visit ? 'visit' : payment.type)}</strong>
        <span className={saved ? 'badge badge--success' : 'badge badge--warning'}>
          {t(saved ? 'saved' : 'notSavedYet')}
        </span>
      </p>
      <p>{t('patientWithFile', { name: patient.full_name, fileNumber: patient.file_number })}</p>
      <p className="prepared__amount">
        {formatMoney(visit ? visit.cost : payment.amount, i18n.language)}
      </p>
      <p>{formatDate(visit ? visit.visit_date : payment.payment_date, i18n.language)}</p>
      <p className="prepared__text" dir="auto">
        {visit ? visit.treatment : payment.note}
      </p>

      {errorKey && (
        <p className="alert" role="alert">
          {t(errorKey)}
        </p>
      )}

      {saved && (
        <Link className="btn prepared__link" to={`/patients/${patient.id}`}>
          {t('openPatient')}
        </Link>
      )}
      {!saved && isReplaced && <p className="prepared__text">{t('replacedByNewer')}</p>}
      {!saved && !isReplaced && (
        <button className="btn btn--primary" type="button" onClick={openForm} disabled={isLoading}>
          {t('reviewAndSave')}
        </button>
      )}

      {isFormOpen && visit && <VisitForm preparedValues={visit} {...formProps} />}
      {isFormOpen && payment && (
        <PaymentForm preparedValues={payment} totals={totals} {...formProps} />
      )}
    </div>
  );
}
