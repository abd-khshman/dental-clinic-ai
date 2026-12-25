import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { formatDate, formatMoney } from '../format.js';
import { AccountStatus } from './AccountStatus.jsx';
import { Avatar } from './Avatar.jsx';
import { Icon } from './Icon.jsx';
import './PatientCard.css';

// One patient, drawn as a paper file with its number on the tab.
export function PatientCard({ patient }) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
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
              <h2 className="patient-card__name">
                {/* state: the search and page of the list, such as "?search=omar&page=2", so the
                    patient page can link back to the same place. It is not shown in the URL. */}
                <Link
                  className="patient-card__link"
                  to={`/patients/${patient.id}`}
                  state={{ listSearch: location.search }}
                >
                  {patient.full_name}
                </Link>
              </h2>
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
              <AccountStatus balance={patient.balance} />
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
