import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useParams } from 'react-router';
import { sendRequest } from '../api.js';
import { Avatar } from '../components/Avatar.jsx';
import { Icon } from '../components/Icon.jsx';
import { PatientBalance } from '../components/PatientBalance.jsx';
import { PaymentsList } from '../components/PaymentsList.jsx';
import { PatientForm } from '../components/PatientForm.jsx';
import { VisitsSheet } from '../components/VisitsSheet.jsx';
import '../components/PatientCard.css'; // the top of the page is drawn like the card in the list
import './PatientPage.css';

// onSessionExpired is called when the 8 hours of the login have ended.
export function PatientPage({ onSessionExpired }) {
  const { t } = useTranslation();
  const { id } = useParams(); // the ":id" part of the URL
  const location = useLocation();

  const [patient, setPatient] = useState(null); // null = not loaded yet
  const [totals, setTotals] = useState(null); // the balance, and the totals it comes from
  const [visits, setVisits] = useState([]); // newest first
  const [payments, setPayments] = useState([]); // newest first
  const [errorKey, setErrorKey] = useState(''); // a translation key. Empty = no error
  const [attempt, setAttempt] = useState(1); // "Try again" adds 1, which runs the effect again

  const [isEditing, setIsEditing] = useState(false); // the "edit patient" form is open

  // The card sends the search and page of the list with the link.
  // There is no state when the page is opened from its URL directly.
  const listUrl = `/patients${location.state?.listSearch ?? ''}`;

  // The browser keeps the scroll position of the list, so we go to the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
        if (!isCurrent) return;
        if (error.status === 401) return onSessionExpired();
        // 400 = the id in the URL is not a number, such as /patients/abc
        const isNotFound = error.status === 404 || error.status === 400;
        setErrorKey(isNotFound ? 'patientNotFound' : 'serverError');
      }
    }

    loadPage();

    // Runs when the user leaves the page. An answer that arrives later is ignored.
    return () => {
      isCurrent = false;
    };
  }, [id, attempt]);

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
          <PatientHeader patient={patient} totals={totals} onEdit={() => setIsEditing(true)} />
          <div className="patient-records">
            <VisitsSheet visits={visits} />
            <PaymentsList payments={payments} />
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
        </>
      )}
    </>
  );
}

// The details and balance of the patient, drawn as the same paper file as in the list.
function PatientHeader({ patient, totals, onEdit }) {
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
            <button
              className="btn btn--with-icon patient-head__edit"
              type="button"
              onClick={onEdit}
            >
              <Icon name="edit" />
              {t('editPatient')}
            </button>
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
