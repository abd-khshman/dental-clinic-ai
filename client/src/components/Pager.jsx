import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon.jsx';
import './Pager.css';

const MAX_FULL_LIST = 7; // with more pages than this, some numbers are replaced by "…"

// (5, 21) -> [1, 4, 5, 6, 21]: the first page, the last one, and the current one with its neighbors.
function getShownPages(page, pageCount) {
  const allPages = Array.from({ length: pageCount }, (_, index) => index + 1); // [1, 2, 3, ...]
  if (pageCount <= MAX_FULL_LIST) return allPages;

  return allPages.filter(
    (number) => number === 1 || number === pageCount || Math.abs(number - page) <= 1,
  );
}

// page, pageSize and total come from the API. onPageChange receives the number of the chosen page.
export function Pager({ page, pageSize, total, onPageChange }) {
  const { t } = useTranslation();
  const pageCount = Math.ceil(total / pageSize);
  const shownPages = getShownPages(page, pageCount);

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total); // the last page is usually not full

  return (
    <div className="pager">
      <p className="pager__info">{t('pageRange', { from, to, total })}</p>

      {pageCount > 1 && (
        <nav className="pager__buttons" aria-label={t('pages')}>
          <button
            className="icon-btn"
            type="button"
            aria-label={t('previousPage')}
            disabled={page === 1}
            onClick={() => onPageChange(page - 1)}
          >
            <Icon name="previous" isDirectional />
          </button>

          {shownPages.map((number, index) => (
            <Fragment key={number}>
              {/* Some pages are missing between this number and the one before it */}
              {index > 0 && number - shownPages[index - 1] > 1 && (
                <span className="pager__gap">…</span>
              )}
              <button
                className="icon-btn pager__page"
                type="button"
                aria-label={t('pageNumber', { number })}
                aria-current={number === page ? 'page' : undefined}
                onClick={() => onPageChange(number)}
              >
                {number}
              </button>
            </Fragment>
          ))}

          <button
            className="icon-btn"
            type="button"
            aria-label={t('nextPage')}
            disabled={page === pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            <Icon name="next" isDirectional />
          </button>
        </nav>
      )}
    </div>
  );
}
