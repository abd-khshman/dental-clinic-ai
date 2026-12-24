import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sendRequest } from './api.js';
import { LoginPage } from './pages/LoginPage.jsx';

export function App() {
  const [user, setUser] = useState(null); // null = not logged in
  const [isChecking, setIsChecking] = useState(true);

  // After a refresh the state is empty, but the cookie is still in the browser.
  // JavaScript cannot read it, so we ask the API who is logged in.
  useEffect(() => {
    async function loadUser() {
      try {
        const data = await sendRequest('GET', '/auth/me');
        setUser(data.user);
      } catch {
        // Not logged in (401), or no connection. In both cases the login page is shown.
      } finally {
        setIsChecking(false);
      }
    }

    loadUser();
  }, []); // [] = only once, when the page opens

  if (isChecking) return null; // an empty page for a moment, so the login page does not flash
  if (!user) return <LoginPage onLogin={setUser} />;
  return <TemporaryHome user={user} onLogout={() => setUser(null)} />;
}

// Only to check that login works. The patient list will replace it.
function TemporaryHome({ user, onLogout }) {
  const { t } = useTranslation();
  const [hasError, setHasError] = useState(false);

  async function handleLogout() {
    try {
      await sendRequest('POST', '/auth/logout'); // only the server can remove the cookie
      onLogout();
    } catch {
      setHasError(true); // the cookie is still there, so the user stays logged in
    }
  }

  return (
    <main>
      <h1 className="page-title">{user.name}</h1>
      <p>{t(user.role)}</p>
      <button className="btn" type="button" onClick={handleLogout}>
        {t('signOut')}
      </button>
      {hasError && (
        <p className="alert" role="alert">
          {t('serverError')}
        </p>
      )}
    </main>
  );
}
