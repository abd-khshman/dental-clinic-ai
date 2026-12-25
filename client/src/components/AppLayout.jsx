import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';
import { sendRequest } from '../api.js';
import { useConversation } from '../useConversation.js';
import { Avatar } from './Avatar.jsx';
import { Emblem } from './Emblem.jsx';
import { Icon } from './Icon.jsx';
import { LanguageButton } from './LanguageButton.jsx';
import './AppLayout.css';

// The menu and the top bar around every page after login.
// React Router puts the current page in place of <Outlet />.
export function AppLayout({ user, onLogout, onSessionExpired }) {
  const { t } = useTranslation();
  const [hasLogoutError, setHasLogoutError] = useState(false);
  // Kept here because this component stays while the pages change, and is removed at logout.
  const conversation = useConversation({ onSessionExpired });

  async function handleLogout() {
    try {
      await sendRequest('POST', '/auth/logout'); // only the server can remove the cookie
      onLogout();
    } catch {
      setHasLogoutError(true); // the cookie is still there, so the user stays logged in
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar__user">
          <Avatar name={user.name} />
          <p className="sidebar__name">{user.name}</p>
          <p className="sidebar__detail">{t(user.role)}</p>
          <p className="sidebar__detail" dir="ltr">
            {user.email}
          </p>
        </div>

        <nav className="sidebar__links" aria-label={t('mainMenu')}>
          {/* NavLink adds aria-current="page" by itself when its page is open */}
          <NavLink className="sidebar__link" to="/patients">
            <Icon name="users" />
            {t('patients')}
          </NavLink>
          <NavLink className="sidebar__link" to="/assistant">
            <Icon name="chat" />
            {t('assistant')}
          </NavLink>
        </nav>
      </aside>

      <div className="layout__body">
        <header className="topbar">
          <Emblem />
          <div className="topbar__title">
            <p className="topbar__clinic">{t('clinicName')}</p>
            {/* Small screens only, because the menu has no room for the user there */}
            <p className="topbar__user">
              {user.name} ({t(user.role)})
            </p>
          </div>
          <LanguageButton />
          <button
            className="icon-btn"
            type="button"
            aria-label={t('signOut')}
            title={t('signOut')}
            onClick={handleLogout}
          >
            <Icon name="logout" isDirectional />
          </button>
        </header>

        <main className="layout__main">
          {hasLogoutError && (
            <p className="alert" role="alert">
              {t('serverError')}
            </p>
          )}
          {/* AssistantPage reads the context with useOutletContext() */}
          <Outlet context={{ ...conversation, onSessionExpired }} />
        </main>
      </div>
    </div>
  );
}
