import { useTranslation } from 'react-i18next';
import { formatDate, formatMoney } from '../format.js';
import { Icon } from './Icon.jsx';
import './PaymentsList.css';

// The payments and refunds of the patient, newest first, as the API returns them.
// onEdit and onDelete receive the payment whose button was pressed.
// Without onDelete there are no delete buttons, because only the doctor can delete.
export function PaymentsList({ payments, onAdd, onEdit, onDelete }) {
  const { t } = useTranslation();

  return (
    <section>
      <div className="section-head">
        <h2 className="section-title">{t('payments')}</h2>
        <button className="btn btn--primary btn--with-icon btn--add" type="button" onClick={onAdd}>
          <Icon name="plus" />
          {t('addPayment')}
        </button>
      </div>

      {payments.length === 0 ? (
        <p className="payments-empty">{t('noPayments')}</p>
      ) : (
        <ul className="payments-list">
          {payments.map((payment) => (
            <Payment key={payment.id} payment={payment} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </ul>
      )}
    </section>
  );
}

// One payment or refund, drawn as a small receipt.
function Payment({ payment, onEdit, onDelete }) {
  const { t, i18n } = useTranslation();
  const isRefund = payment.type === 'refund';
  const amount = formatMoney(payment.amount, i18n.language);
  const date = formatDate(payment.payment_date, i18n.language);
  // In the labels of the buttons, so screen readers can tell them apart
  const details = { type: t(payment.type), amount, date };

  return (
    <li className="payment">
      <p className="payment__top">
        <span className="payment__amount">{amount}</span>
        {/* The type is "payment" or "refund", and both are also translation keys */}
        <span className={isRefund ? 'badge badge--warning' : 'badge badge--success'}>
          {t(payment.type)}
        </span>
      </p>
      <p>{date}</p>
      {payment.note && (
        <p className="payment__note">
          {/* bdi: the note chooses its own direction, but stays on the same side as the date */}
          <bdi>{payment.note}</bdi>
        </p>
      )}
      <div className="payment__foot">
        <p>{t('addedBy', { name: payment.created_by_name })}</p>
        <div className="payment__tools">
          <button
            className="icon-btn"
            type="button"
            aria-label={t('editPaymentOf', details)}
            onClick={() => onEdit(payment)}
          >
            <Icon name="edit" />
          </button>
          {onDelete && (
            <button
              className="icon-btn icon-btn--danger"
              type="button"
              aria-label={t('deletePaymentOf', details)}
              onClick={() => onDelete(payment)}
            >
              <Icon name="trash" />
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
