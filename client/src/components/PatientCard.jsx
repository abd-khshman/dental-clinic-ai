import { useTranslation } from 'react-i18next';
import { formatDate, formatMoney } from '../format.js';
import { Avatar } from './Avatar.jsx';
import { Icon } from './Icon.jsx';
import './PatientCard.css';

// The balance is text, such as "25.500" or "-10.000". Returns a translation key.
function getAccountStatus(balance) {
  if (balance === '0.000') return 'settled';
  if (balance.startsWith('-')) return 'credit'; // the clinic owes the patient
  return 'due';
}

// One patient, drawn as a paper file with its number on the tab.
export function PatientCard({ patient }) {
  const { t, i18n } = useTranslation();
  const status = getAccountStatus(patient.balance);
  const amount = patient.balance.replace('-', ''); // the status already says who owes whom

  return (
    <li className="patient-card">
      <p className="patient-card__tab">
        {t('file')}{' '}
        <span className="patient-card__number" dir="ltr">
          {patient.file_number}
        </span>
      </p>

      <div className="patient-card__folder">
        <div className="patient-card__page">
          <div className="patient-card__head">
            <Avatar name={patient.full_name} />
            <div>
              <h2 className="patient-card__name">{patient.full_name}</h2>
              {patient.phone && (
                <p className="patient-card__phone">
                  <Icon name="phone" />
                  <span dir="ltr">{patient.phone}</span>
                </p>
              )}
            </div>
          </div>

          <dl className="patient-card__rows">
            <Row label={t('lastVisit')}>
              {patient.last_visit_date
                ? formatDate(patient.last_visit_date, i18n.language)
                : t('none')}
            </Row>
            <Row label={t('lastTreatment')}>
              {/* A treatment may have many lines. The card shows only the first. */}
              {patient.last_treatment ? patient.last_treatment.split('\n')[0] : t('none')}
            </Row>
            <Row label={t('balance')}>{formatMoney(amount, i18n.language)}</Row>
            <Row label={t('accountStatus')}>
              <span className={status === 'due' ? 'badge badge--warning' : 'badge badge--success'}>
                {t(status)}
              </span>
            </Row>
          </dl>
        </div>
      </div>
    </li>
  );
}

// dir="auto": the text chooses its own direction, so a long Arabic treatment is cut at its end
// in the English page too.
function Row({ label, children }) {
  return (
    <div className="patient-card__row">
      <dt>{label}</dt>
      <dd dir="auto">{children}</dd>
    </div>
  );
}

// An empty card with gray lines, shown while the patients are loading.
// aria-hidden: screen readers get the text "Loading" from the page instead.
export function PatientCardSkeleton() {
  return (
    <li className="patient-card" aria-hidden="true">
      <p className="patient-card__tab">
        <span className="skeleton" />
      </p>

      <div className="patient-card__folder">
        <div className="patient-card__page">
          <div className="patient-card__head">
            <span className="skeleton patient-card__avatar-skeleton" />
            <span className="skeleton" />
          </div>

          <div className="patient-card__rows">
            <span className="skeleton" />
            <span className="skeleton" />
            <span className="skeleton" />
            <span className="skeleton" />
          </div>
        </div>
      </div>
    </li>
  );
}
