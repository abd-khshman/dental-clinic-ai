import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { sendRequest } from './api.js';
import { AppLayout } from './components/AppLayout.jsx';
import { AssistantPage } from './pages/AssistantPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { PatientPage } from './pages/PatientPage.jsx';
import { PatientsPage } from './pages/PatientsPage.jsx';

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

  return (
    <Routes>
      {/* No path: it only wraps the pages inside it with the menu and the top bar */}
      <Route
        element={
          <AppLayout
            user={user}
            onLogout={() => setUser(null)}
            onSessionExpired={() => setUser(null)}
          />
        }
      >
        <Route
          path="/patients"
          element={<PatientsPage onSessionExpired={() => setUser(null)} />}
        />
        <Route
          path="/patients/:id"
          element={<PatientPage user={user} onSessionExpired={() => setUser(null)} />}
        />
        <Route path="/assistant" element={<AssistantPage />} />
        {/* Any other URL. "replace" keeps the wrong URL out of the history, so the back button works */}
        <Route path="*" element={<Navigate to="/patients" replace />} />
      </Route>
    </Routes>
  );
}
