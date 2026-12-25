import { useTranslation } from 'react-i18next';
import { formatMoney } from '../format.js';
import { AccountStatus } from './AccountStatus.jsx';
import './PatientBalance.css';

// The balance, and the three totals it comes from.
// totals is the answer of GET /patients/:id/balance.
// The API computes all of the numbers. Nothing is computed here.
export function PatientBalance({ totals }) {
  const { t, i18n } = useTranslation();
  const amount = totals.balance.replace('-', ''); // the status already says who owes whom

  return (
    <section className="patient-balance">
      <div>
        <h2 className="patient-balance__title">{t('balance')}</h2>
        <p className="patient-balance__main">
          <span className="patient-balance__amount">{formatMoney(amount, i18n.language)}</span>
          <AccountStatus balance={totals.balance} />
        </p>
      </div>

      <dl className="patient-balance__totals">
        <Total sign="=" label={t('visitsTotal')} amount={totals.visits_total} />
        <Total sign="−" label={t('paymentsTotal')} amount={totals.payments_total} />
        <Total sign="+" label={t('refundsTotal')} amount={totals.refunds_total} />
      </dl>
    </section>
  );
}

// aria-hidden: screen readers skip the sign, because the label is enough.
function Total({ sign, label, amount }) {
  const { i18n } = useTranslation();

  return (
    <div>
      <dt className="patient-balance__title">
        <span aria-hidden="true">{sign}</span> {label}
      </dt>
      <dd>{formatMoney(amount, i18n.language)}</dd>
    </div>
  );
}
