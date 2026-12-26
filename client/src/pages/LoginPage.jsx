import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sendRequest } from '../api.js';
import { Emblem } from '../components/Emblem.jsx';
import { LanguageButton } from '../components/LanguageButton.jsx';
import { LoginArt } from '../components/LoginArt.jsx';
import './LoginPage.css';

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/; // text @ text . text, without spaces

// For visitors who want to try the app. This password is public on purpose: the account is a
// secretary, which cannot delete anything, and all the data is fake. server/db/seed.js creates it.
const DEMO_ACCOUNT = { email: 'demo@clinic.test', password: 'try-the-clinic' };

// Returns a translation key for each wrong field, e.g. { email: 'invalidEmail' }.
// Keys, not texts, so the messages also change when the language changes.
function findErrors(email, password) {
  const errors = {};

  if (!email) errors.email = 'requiredField';
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'invalidEmail';

  if (!password) errors.password = 'requiredField';

  return errors;
}

// onLogin receives the user after a successful login.
export function LoginPage({ onLogin }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({}); // one wrong field, shown under it
  const [formError, setFormError] = useState(''); // the login itself failed, shown above the form
  const [isSending, setIsSending] = useState(false);

  // account: { email, password }
  async function logIn(account) {
    setErrors({});
    setFormError('');
    setIsSending(true);
    try {
      const data = await sendRequest('POST', '/auth/login', account);
      onLogin(data.user);
    } catch (error) {
      if (error.status === 401) setFormError('wrongLogin');
      else if (error.status === 400) setErrors({ email: 'invalidEmail' }); // our check missed it
      else if (error.status === 429) setFormError('tooManyLogins');
      else setFormError('serverError');
      setIsSending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault(); // stops the browser from reloading the page

    const newErrors = findErrors(email, password);
    setErrors(newErrors);
    setFormError('');

    // Moves the cursor to the first wrong field, and sends nothing.
    const fields = event.currentTarget.elements;
    if (newErrors.email) return fields.email.focus();
    if (newErrors.password) return fields.password.focus();

    logIn({ email, password });
  }

  return (
    <main className="login">
      <div className="login__frame">
        <section className="login__scene">
          <p className="login__phrase">{t('loginPhrase')}</p>
          <LoginArt />
        </section>

        <section className="login__panel">
          <div className="login__top">
            <Emblem />
            <LanguageButton />
          </div>

          <div>
            <h1 className="page-title">{t('signIn')}</h1>
            <p className="login__hint">{t('loginHint')}</p>
          </div>

          {/* noValidate turns off the browser's own messages, so ours are shown instead */}
          <form className="login__form" onSubmit={handleSubmit} noValidate>
            {formError && (
              <p className="alert" role="alert">
                {t(formError)}
              </p>
            )}

            <div className="field">
              <label className="field__label" htmlFor="email">
                {t('email')}
              </label>
              <input
                className="input"
                id="email"
                name="email"
                type="email"
                dir="ltr"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby="email-error"
              />
              <p className="field__error" id="email-error">
                {errors.email && t(errors.email)}
              </p>
            </div>

            <div className="field">
              <label className="field__label" htmlFor="password">
                {t('password')}
              </label>
              <input
                className="input"
                id="password"
                name="password"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(errors.password)}
                aria-describedby="password-error"
              />
              <p className="field__error" id="password-error">
                {errors.password && t(errors.password)}
              </p>
            </div>

            {/* disabled while sending, so a double press does not send two requests */}
            <button className="btn btn--primary" type="submit" disabled={isSending}>
              {t('signIn')}
            </button>
          </form>

          <div className="login__demo">
            <p className="login__hint">{t('demoHint')}</p>
            <button
              className="btn"
              type="button"
              disabled={isSending}
              onClick={() => logIn(DEMO_ACCOUNT)}
            >
              {t('demoSignIn')}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
