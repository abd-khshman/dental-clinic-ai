import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import './Dialog.css';

// A window above the page. It is open as long as it is rendered.
// onClose runs after "Cancel" or the Esc key, and the parent then stops rendering it.
export function Dialog({ title, onClose, children }) {
  const dialogRef = useRef(null);
  const titleId = useId(); // a unique id, so aria-labelledby can point to the title

  // <dialog> starts closed. showModal opens it, moves the focus inside it,
  // and blocks the page behind it. The browser does all of this.
  useEffect(() => {
    // In development, StrictMode runs effects twice, and the second time it is already open.
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  return (
    <dialog className="dialog" ref={dialogRef} aria-labelledby={titleId} onClose={onClose}>
      <h2 className="dialog__title" id={titleId}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}

// The buttons at the end of a dialog: "Cancel", then the main button (children).
export function DialogActions({ children }) {
  const { t } = useTranslation();

  // close() also returns the focus to the button that opened the dialog.
  function handleCancel(event) {
    event.currentTarget.closest('dialog').close();
  }

  return (
    <div className="dialog__actions">
      <button className="btn" type="button" onClick={handleCancel}>
        {t('cancel')}
      </button>
      {children}
    </div>
  );
}
