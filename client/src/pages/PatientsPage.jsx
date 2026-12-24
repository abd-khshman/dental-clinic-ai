import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { sendRequest } from '../api.js';
import { PatientCard, PatientCardSkeleton } from '../components/PatientCard.jsx';
import { SearchBox } from '../components/SearchBox.jsx';
import './PatientsPage.css';

// onSessionExpired is called when the 8 hours of the login have ended.
export function PatientsPage({ onSessionExpired }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams(); // the part of the URL after "?"
  const search = searchParams.get('search') ?? '';

  // The last answer of the API, with the search it belongs to. null = nothing loaded yet.
  const [result, setResult] = useState(null);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(1); // "Try again" adds 1, which runs the effect again

  const isLoading = !result && !hasError;

  useEffect(() => {
    let isCurrent = true;

    async function loadPatients() {
      setHasError(false);
      try {
        // URLSearchParams writes Arabic letters, spaces and & in a form that is safe in a URL.
        const query = search ? `?${new URLSearchParams({ search })}` : '';
        const data = await sendRequest('GET', `/patients${query}`);
        if (isCurrent) setResult({ ...data, search });
      } catch (error) {
        if (!isCurrent) return;
        if (error.status === 401) return onSessionExpired();
        setResult(null);
        setHasError(true);
      }
    }

    loadPatients();

    // Runs when the search changes. An older answer may arrive after the newer one, so it is ignored.
    return () => {
      isCurrent = false;
    };
  }, [search, attempt]);

  // replace: the back button leaves the page, instead of going through every search.
  function handleSearch(newSearch) {
    setSearchParams(newSearch ? { search: newSearch } : {}, { replace: true });
  }

  return (
    <>
      <div className="patients-header">
        <h1 className="page-title">{t('patients')}</h1>
        <SearchBox search={search} onSearch={handleSearch} />
      </div>

      {isLoading && (
        <>
          <p className="sr-only" role="status">
            {t('loading')}
          </p>
          <ul className="patients-grid">
            <PatientCardSkeleton />
            <PatientCardSkeleton />
            <PatientCardSkeleton />
            <PatientCardSkeleton />
            <PatientCardSkeleton />
            <PatientCardSkeleton />
          </ul>
        </>
      )}

      {hasError && (
        <div className="patients-message" role="alert">
          <p>{t('serverError')}</p>
          <button className="btn" type="button" onClick={() => setAttempt(attempt + 1)}>
            {t('retry')}
          </button>
        </div>
      )}

      {/* result.search, not search: while a new search is loading, this is still the old answer */}
      {result?.patients.length === 0 && !result.search && (
        <div className="patients-message">
          <p>{t('noPatients')}</p>
        </div>
      )}

      {result?.patients.length === 0 && result.search && (
        <div className="patients-message">
          <p>{t('noResults')}</p>
          <button className="btn" type="button" onClick={() => handleSearch('')}>
            {t('clearSearch')}
          </button>
        </div>
      )}

      {result?.patients.length > 0 && (
        <ul className="patients-grid">
          {result.patients.map((patient) => (
            <PatientCard key={patient.id} patient={patient} />
          ))}
        </ul>
      )}
    </>
  );
}
