import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sendRequest } from '../api.js';
import { Dialog, DialogActions } from './Dialog.jsx';

// Asks before deleting. path is what the DELETE request is sent to, e.g. "/visits/3".
// The browser puts the focus on "Cancel", the first button, so Enter does not delete by mistake.
export function DeleteDialog({ title, text, path, onDeleted, onClose, onSessionExpired }) {
  const { t } = useTranslation();
  const [errorKey, setErrorKey] = useState(''); // a translation key. Empty = no error
  const [isSending, setIsSending] = useState(false);

  async function handleDelete(event) {
    const dialog = event.currentTarget.closest('dialog');
    setErrorKey('');
    setIsSending(true);

    try {
      await sendRequest('DELETE', path);
    } catch (error) {
      if (error.status === 401) return onSessionExpired();
      // 404 = someone else has already deleted it. That is what the user wanted, so we continue.
      if (error.status !== 404) {
        // 403 = not a doctor, for example after another person logged in from another tab
        setErrorKey(error.status === 403 ? 'deleteNotAllowed' : 'serverError');
        setIsSending(false);
        return;
      }
    }

    onDeleted();
    dialog.close(); // this also runs onClose
  }

  return (
    <Dialog title={title} onClose={onClose}>
      {/* Not a form, but it needs the same spaces between its parts */}
      <div className="dialog__form">
        {errorKey && (
          <p className="alert" role="alert">
            {t(errorKey)}
          </p>
        )}

        <p>{text}</p>

        <DialogActions>
          <button
            className="btn btn--danger"
            type="button"
            onClick={handleDelete}
            disabled={isSending}
          >
            {t('delete')}
          </button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
