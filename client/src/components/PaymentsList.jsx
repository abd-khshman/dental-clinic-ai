import { useTranslation } from 'react-i18next';
import { formatDate, formatMoney } from '../format.js';
import './PaymentsList.css';

// The payments and refunds of the patient, newest first, as the API returns them.
export function PaymentsList({ payments }) {
  const { t } = useTranslation();

  return (
    <section>
      <h2 className="section-title">{t('payments')}</h2>

      {payments.length === 0 ? (
        <p className="payments-empty">{t('noPayments')}</p>
      ) : (
        <ul className="payments-list">
          {payments.map((payment) => (
            <Payment key={payment.id} payment={payment} />
          ))}
        </ul>
      )}
    </section>
  );
}

// One payment or refund, drawn as a small receipt.
function Payment({ payment }) {
  const { t, i18n } = useTranslation();
  const isRefund = payment.type === 'refund';

  return (
    <li className="payment">
      <p className="payment__top">
        <span className="payment__amount">{formatMoney(payment.amount, i18n.language)}</span>
        {/* The type is "payment" or "refund", and both are also translation keys */}
        <span className={isRefund ? 'badge badge--warning' : 'badge badge--success'}>
          {t(payment.type)}
        </span>
      </p>
      <p>{formatDate(payment.payment_date, i18n.language)}</p>
      {payment.note && (
        <p className="payment__note">
          {/* bdi: the note chooses its own direction, but stays on the same side as the date */}
          <bdi>{payment.note}</bdi>
        </p>
      )}
      <p className="payment__added-by">{t('addedBy', { name: payment.created_by_name })}</p>
    </li>
  );
}
