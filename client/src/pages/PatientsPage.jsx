import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { sendRequest } from '../api.js';
import { Icon } from '../components/Icon.jsx';
import { Pager } from '../components/Pager.jsx';
import { PatientCard, PatientCardSkeleton } from '../components/PatientCard.jsx';
import { PatientForm } from '../components/PatientForm.jsx';
import { SearchBox } from '../components/SearchBox.jsx';
import './PatientsPage.css';

// The page number in the URL. Anything that is not a page number, such as "abc" or "0", means page 1.
function readPage(text) {
  const page = Number(text);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

// The part after "?", for both our URL and the API, because they use the same names.
// Page 1 and an empty search are left out. URLSearchParams makes Arabic letters, spaces and & safe.
function buildParams(search, page) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (page > 1) params.set('page', page);
  return params;
}

// onSessionExpired is called when the 8 hours of the login have ended.
export function PatientsPage({ onSessionExpired }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams(); // the part of the URL after "?"
  const search = searchParams.get('search') ?? '';
  const page = readPage(searchParams.get('page'));
  const location = useLocation();
  const navigate = useNavigate();

  // The last answer of the API, with the search it belongs to. null = nothing loaded yet.
  const [result, setResult] = useState(null);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(1); // "Try again" adds 1, which runs the effect again

  const [isAdding, setIsAdding] = useState(false); // the "add patient" form is open

  const titleRef = useRef(null); // the <h1> on the page

  const isLoading = !result && !hasError;

  useEffect(() => {
    let isCurrent = true;

    async function loadPatients() {
      setHasError(false);
      try {
        const query = buildParams(search, page).toString();
        const data = await sendRequest('GET', query ? `/patients?${query}` : '/patients');
        if (!isCurrent) return;

        // A page after the last one, for example from an old link. Changing the URL loads the last page.
        const lastPage = Math.max(1, Math.ceil(data.total / data.pageSize));
        if (page > lastPage) {
          setSearchParams(buildParams(search, lastPage), { replace: true });
          return;
        }

        setResult({ ...data, search });
      } catch (error) {
        if (!isCurrent) return;
        if (error.status === 401) return onSessionExpired();
        setResult(null);
        setHasError(true);
      }
    }

    loadPatients();

    // Runs when the search or the page changes. An older answer may arrive after the newer one, so it is ignored.
    return () => {
      isCurrent = false;
    };
  }, [search, page, attempt]);

  // A new search always starts at page 1, because the old page may not exist in its results.
  // replace: the back button does not go through every search.
  function handleSearch(newSearch) {
    setSearchParams(buildParams(newSearch, 1), { replace: true });
  }

  // No replace here, so the back button returns to the page before.
  function handlePageChange(newPage) {
    if (newPage === page) return;

    setSearchParams(buildParams(search, newPage));
    window.scrollTo(0, 0);
    // The pressed button is now far below, so the keyboard and screen readers start from the title.
    titleRef.current.focus({ preventScroll: true });
  }

  // state: "Back to patients" returns to the same search and page, as with a card.
  function handleSaved(patient) {
    navigate(`/patients/${patient.id}`, { state: { listSearch: location.search } });
  }

  return (
    <>
      <div className="patients-header">
        {/* tabIndex -1: our code can focus it, but the Tab key skips it */}
        <h1 className="page-title" ref={titleRef} tabIndex={-1}>
          {t('patients')}
        </h1>
        <SearchBox search={search} onSearch={handleSearch} />
        <button
          className="btn btn--primary btn--with-icon btn--add"
          type="button"
          onClick={() => setIsAdding(true)}
        >
          <Icon name="plus" />
          {t('addPatient')}
        </button>
      </div>

      {isAdding && (
        <PatientForm
          onSaved={handleSaved}
          onClose={() => setIsAdding(false)}
          onSessionExpired={onSessionExpired}
        />
      )}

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
        <>
          <ul className="patients-grid">
            {result.patients.map((patient) => (
              <PatientCard key={patient.id} patient={patient} />
            ))}
          </ul>
          {/* result.page, not page: the number always matches the cards on the screen */}
          <Pager
            page={result.page}
            pageSize={result.pageSize}
            total={result.total}
            onPageChange={handlePageChange}
          />
        </>
      )}
    </>
  );
}
