import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { sendRequest } from '../api.js';
import { Avatar } from '../components/Avatar.jsx';
import { DeleteDialog } from '../components/DeleteDialog.jsx';
import { Icon } from '../components/Icon.jsx';
import { PatientBalance } from '../components/PatientBalance.jsx';
import { PaymentsList } from '../components/PaymentsList.jsx';
import { PatientForm } from '../components/PatientForm.jsx';
import { PaymentForm } from '../components/PaymentForm.jsx';
import { VisitForm } from '../components/VisitForm.jsx';
import { formatSheetDate, VisitsSheet } from '../components/VisitsSheet.jsx';
import { formatDate, formatMoney } from '../format.js';
import '../components/PatientCard.css'; // the top of the page is drawn like the card in the list
import './PatientPage.css';

// user is the one who is logged in.
// onSessionExpired is called when the 8 hours of the login have ended.
export function PatientPage({ user, onSessionExpired }) {
  const { t, i18n } = useTranslation();
  const { id } = useParams(); // the ":id" part of the URL
  const location = useLocation();
  const navigate = useNavigate();

  const [patient, setPatient] = useState(null); // null = not loaded yet
  const [totals, setTotals] = useState(null); // the balance, and the totals it comes from
  const [visits, setVisits] = useState([]); // newest first
  const [payments, setPayments] = useState([]); // newest first
  const [errorKey, setErrorKey] = useState(''); // a translation key. Empty = no error
  const [attempt, setAttempt] = useState(1); // "Try again" adds 1, which runs the effect again

  const [isEditing, setIsEditing] = useState(false); // the "edit patient" form is open
  const [isAddingVisit, setIsAddingVisit] = useState(false); // the "add visit" form is open
  const [editedVisit, setEditedVisit] = useState(null); // the visit in the "edit visit" form
  const [isAddingPayment, setIsAddingPayment] = useState(false); // the "add payment" form is open
  const [editedPayment, setEditedPayment] = useState(null); // the one in the "edit payment" form
  const [isDeleting, setIsDeleting] = useState(false); // the "delete patient" message is open
  const [visitToDelete, setVisitToDelete] = useState(null); // waiting for "Delete" or "Cancel"
  const [paymentToDelete, setPaymentToDelete] = useState(null);

  // Only hides the buttons. The API is what really refuses a secretary, with a 403.
  const canDelete = user.role === 'doctor';
  const isRefundToDelete = paymentToDelete?.type === 'refund';

  // The card sends the search and page of the list with the link.
  // There is no state when the page is opened from its URL directly.
  const listUrl = `/patients${location.state?.listSearch ?? ''}`;

  // The browser keeps the scroll position of the list, so we go to the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Shows the error in place of the whole page, so old data is never shown as if it were new.
  function handleLoadError(error) {
    if (error.status === 401) return onSessionExpired();
    setPatient(null);
    // 400 = the id in the URL is not a number, such as /patients/abc
    const isNotFound = error.status === 404 || error.status === 400;
    setErrorKey(isNotFound ? 'patientNotFound' : 'serverError');
  }

  useEffect(() => {
    let isCurrent = true;

    async function loadPage() {
      setPatient(null);
      setErrorKey('');
      try {
        // The requests are sent at the same time. If one fails, the whole page shows the error.
        const [patientData, balanceData, visitsData, paymentsData] = await Promise.all([
          sendRequest('GET', `/patients/${id}`),
          sendRequest('GET', `/patients/${id}/balance`),
          sendRequest('GET', `/patients/${id}/visits`),
          sendRequest('GET', `/patients/${id}/payments`),
        ]);
        if (!isCurrent) return;
        setPatient(patientData.patient);
        setTotals(balanceData);
        setVisits(visitsData.visits);
        setPayments(paymentsData.payments);
      } catch (error) {
        if (isCurrent) handleLoadError(error);
      }
    }

    loadPage();

    // Runs when the user leaves the page. An answer that arrives later is ignored.
    return () => {
      isCurrent = false;
    };
  }, [id, attempt]);

  // Runs after a visit is saved or deleted.
  // The old visits stay on the page until the new ones arrive.
  // The balance is asked for again too, because only the API computes it.
  async function refreshVisits() {
    try {
      const [balanceData, visitsData] = await Promise.all([
        sendRequest('GET', `/patients/${id}/balance`),
        sendRequest('GET', `/patients/${id}/visits`),
      ]);
      setTotals(balanceData);
      setVisits(visitsData.visits);
    } catch (error) {
      handleLoadError(error);
    }
  }

  // The same, after a payment or refund is saved or deleted.
  async function refreshPayments() {
    try {
      const [balanceData, paymentsData] = await Promise.all([
        sendRequest('GET', `/patients/${id}/balance`),
        sendRequest('GET', `/patients/${id}/payments`),
      ]);
      setTotals(balanceData);
      setPayments(paymentsData.payments);
    } catch (error) {
      handleLoadError(error);
    }
  }

  // replace: the back button does not return to a patient who is deleted.
  function leaveDeletedPatient() {
    navigate(listUrl, { replace: true });
  }

  function closeVisitForm() {
    setIsAddingVisit(false);
    setEditedVisit(null);
  }

  function closePaymentForm() {
    setIsAddingPayment(false);
    setEditedPayment(null);
  }

  return (
    <>
      <Link className="btn btn--quiet patient-back" to={listUrl}>
        <Icon name="previous" isDirectional />
        {t('backToPatients')}
      </Link>

      {!patient && !errorKey && (
        <>
          <p className="sr-only" role="status">
            {t('loading')}
          </p>
          <PatientHeaderSkeleton />
        </>
      )}

      {errorKey && (
        <p className="alert" role="alert">
          {t(errorKey)}
        </p>
      )}

      {/* Trying again does not help when the patient does not exist */}
      {errorKey === 'serverError' && (
        <button className="btn patient-retry" type="button" onClick={() => setAttempt(attempt + 1)}>
          {t('retry')}
        </button>
      )}

      {patient && (
        <>
          <PatientHeader
            patient={patient}
            totals={totals}
            onEdit={() => setIsEditing(true)}
            onDelete={canDelete ? () => setIsDeleting(true) : undefined}
          />
          <div className="patient-records">
            <VisitsSheet
              patient={patient}
              visits={visits}
              onAdd={() => setIsAddingVisit(true)}
              onEdit={setEditedVisit}
              onDelete={canDelete ? setVisitToDelete : undefined}
            />
            <PaymentsList
              payments={payments}
              onAdd={() => setIsAddingPayment(true)}
              onEdit={setEditedPayment}
              onDelete={canDelete ? setPaymentToDelete : undefined}
            />
          </div>

          {/* The API returns the saved patient, so the new data is shown without loading again */}
          {isEditing && (
            <PatientForm
              patient={patient}
              onSaved={setPatient}
              onClose={() => setIsEditing(false)}
              onSessionExpired={onSessionExpired}
            />
          )}

          {(isAddingVisit || editedVisit) && (
            <VisitForm
              patientId={id}
              visit={editedVisit}
              onSaved={refreshVisits}
              onClose={closeVisitForm}
              onSessionExpired={onSessionExpired}
            />
          )}

          {(isAddingPayment || editedPayment) && (
            <PaymentForm
              patientId={id}
              payment={editedPayment}
              totals={totals}
              onSaved={refreshPayments}
              onClose={closePaymentForm}
              onSessionExpired={onSessionExpired}
            />
          )}

          {isDeleting && (
            <DeleteDialog
              title={t('deletePatientTitle')}
              text={t('deletePatientText', {
                name: patient.full_name,
                fileNumber: patient.file_number,
              })}
              path={`/patients/${id}`}
              onDeleted={leaveDeletedPatient}
              onClose={() => setIsDeleting(false)}
              onSessionExpired={onSessionExpired}
            />
          )}

          {visitToDelete && (
            <DeleteDialog
              title={t('deleteVisitTitle')}
              text={t('deleteVisitText', {
                date: formatSheetDate(visitToDelete.visit_date),
                amount: formatMoney(visitToDelete.cost, i18n.language),
              })}
              path={`/visits/${visitToDelete.id}`}
              onDeleted={refreshVisits}
              onClose={() => setVisitToDelete(null)}
              onSessionExpired={onSessionExpired}
            />
          )}

          {paymentToDelete && (
            <DeleteDialog
              title={t(isRefundToDelete ? 'deleteRefundTitle' : 'deletePaymentTitle')}
              text={t(isRefundToDelete ? 'deleteRefundText' : 'deletePaymentText', {
                date: formatDate(paymentToDelete.payment_date, i18n.language),
                amount: formatMoney(paymentToDelete.amount, i18n.language),
              })}
              path={`/payments/${paymentToDelete.id}`}
              onDeleted={refreshPayments}
              onClose={() => setPaymentToDelete(null)}
              onSessionExpired={onSessionExpired}
            />
          )}
        </>
      )}
    </>
  );
}

// The details and balance of the patient, drawn as the same paper file as in the list.
// Without onDelete there is no delete button, because only the doctor can delete.
function PatientHeader({ patient, totals, onEdit, onDelete }) {
  const { t } = useTranslation();

  return (
    <header className="patient-card">
      <p className="patient-card__tab">
        {t('file')}{' '}
        <span className="patient-card__number" dir="ltr">
          {patient.file_number}
        </span>
      </p>

      <div className="patient-card__folder">
        <div className="patient-card__page">
          <div className="patient-card__head patient-head">
            <Avatar name={patient.full_name} />
            <div className="patient-head__text">
              <h1 className="page-title patient-name">{patient.full_name}</h1>
              {patient.phone && (
                <p className="patient-card__phone">
                  <Icon name="phone" />
                  <span dir="ltr">{patient.phone}</span>
                </p>
              )}
            </div>
            <div className="patient-head__actions">
              <button className="btn btn--with-icon" type="button" onClick={onEdit}>
                <Icon name="edit" />
                {t('editPatient')}
              </button>
              {onDelete && (
                <button
                  className="btn btn--danger-quiet btn--with-icon"
                  type="button"
                  onClick={onDelete}
                >
                  <Icon name="trash" />
                  {t('deletePatient')}
                </button>
              )}
            </div>
          </div>

          <PatientBalance totals={totals} />

          <section className="patient-notes">
            <h2 className="patient-notes__title">{t('medicalNotes')}</h2>
            {/* bdi: the text chooses its own direction, but stays under its title */}
            <p className="patient-notes__text">
              <bdi>{patient.medical_notes ?? t('none')}</bdi>
            </p>
          </section>
        </div>
      </div>
    </header>
  );
}

// The same shape with gray lines, shown while the patient is loading.
// aria-hidden: screen readers get the text "Loading" from the page instead.
function PatientHeaderSkeleton() {
  return (
    <div className="patient-card" aria-hidden="true">
      <p className="patient-card__tab">
        <span className="skeleton" />
      </p>

      <div className="patient-card__folder">
        <div className="patient-card__page">
          <div className="patient-card__head">
            <span className="skeleton patient-card__avatar-skeleton" />
            <span className="skeleton" />
          </div>

          <div className="patient-balance">
            <span className="skeleton" />
          </div>

          <div className="patient-notes">
            <span className="skeleton" />
          </div>
        </div>
      </div>
    </div>
  );
}
