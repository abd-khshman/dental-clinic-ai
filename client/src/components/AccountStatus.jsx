import { useTranslation } from 'react-i18next';

// The balance is text, such as "25.500" or "-10.000". Returns a translation key.
function getStatus(balance) {
  if (balance === '0.000') return 'settled';
  if (balance.startsWith('-')) return 'credit'; // the clinic owes the patient
  return 'due';
}

// The colored badge that says who owes whom.
export function AccountStatus({ balance }) {
  const { t } = useTranslation();
  const status = getStatus(balance);

  return (
    <span className={status === 'due' ? 'badge badge--warning' : 'badge badge--success'}>
      {t(status)}
    </span>
  );
}
