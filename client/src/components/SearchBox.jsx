import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon.jsx';
import './SearchBox.css';

const WAIT_MS = 300; // after the last key

// search is the current search. onSearch receives the new one, after the user stops typing.
export function SearchBox({ search, onSearch }) {
  const { t } = useTranslation();
  const [text, setText] = useState(search); // changes with every key, before the search does
  const [previousSearch, setPreviousSearch] = useState(search);
  const [sentSearch, setSentSearch] = useState(null); // sent by this box, and not back in "search" yet

  // Updates the input when the search changes from outside, for example by "Clear search" or the back
  // button. A search that this box sent is skipped, because the user may have typed more letters since.
  // Not a useEffect: it would also run when the page opens, and could delete the first letters typed.
  if (search !== previousSearch) {
    setPreviousSearch(search);
    setSentSearch(null);
    if (search !== sentSearch) setText(search);
  }

  // Every key changes the text, so the cleanup cancels the old timer and a new one starts.
  // Only the last timer reaches its end.
  useEffect(() => {
    const newSearch = text.trim();
    if (newSearch === search) return;

    const timer = setTimeout(() => {
      setSentSearch(newSearch);
      onSearch(newSearch);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <div className="search" role="search">
      <label className="sr-only" htmlFor="search">
        {t('searchLabel')}
      </label>
      <Icon name="search" />
      <input
        className="input"
        id="search"
        type="search"
        autoComplete="off"
        maxLength={100} // the API refuses a longer search
        placeholder={t('searchHint')}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </div>
  );
}
