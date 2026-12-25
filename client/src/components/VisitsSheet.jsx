import { useTranslation } from 'react-i18next';
import { formatMoney } from '../format.js';
import { Emblem } from './Emblem.jsx';
import './VisitsSheet.css';

const MIN_LINES = 14; // a sheet with few visits still looks like a full page
const MIN_BLANK_LINES = 2; // a long sheet still ends with empty lines

// "2026-03-24" -> "24.3.2026", as the date is written on the paper sheet.
function formatSheetDate(date) {
  return date.split('-').map(Number).reverse().join('.'); // Number: "03" becomes 3
}

// Each line of the treatment is on its own line of the sheet.
// At least two lines, because the second one also shows who added the visit.
function splitTreatment(treatment) {
  const lines = treatment.split('\n');
  return lines.length === 1 ? [lines[0], ''] : lines;
}

// All the visits of the patient, on a lined sheet like the paper one at the clinic.
export function VisitsSheet({ visits }) {
  const { t } = useTranslation();

  // The API returns the newest first, and the sheet starts with the oldest.
  // toReversed returns a new array, because React data must not be changed in place.
  const oldestFirst = visits.toReversed();

  let usedLines = 0;
  for (const visit of visits) usedLines += splitTreatment(visit.treatment).length;
  const blankLines = Math.max(MIN_BLANK_LINES, MIN_LINES - usedLines);

  return (
    <section>
      <h2 className="section-title">{t('visits')}</h2>

      <div className="visits-sheet">
        <div className="visits-sheet__head">
          <Emblem />
          <p className="visits-sheet__clinic">{t('clinicName')}</p>
        </div>

        {/* dir="rtl" in both languages, so the columns stay in the same places as on the paper */}
        <table className="visits-table" dir="rtl">
          <thead>
            <tr>
              {/* These two have no title on the paper, so only screen readers get one */}
              <th className="visits-table__cost" scope="col">
                <span className="sr-only">{t('cost')}</span>
              </th>
              <th scope="col">
                <span className="sr-only">{t('treatment')}</span>
              </th>
              <th className="visits-table__date" scope="col">
                {t('date')}
              </th>
            </tr>
          </thead>

          {visits.length === 0 && (
            <tbody>
              <tr>
                <td className="visits-table__empty" colSpan={3}>
                  {t('noVisits')}
                </td>
              </tr>
            </tbody>
          )}

          {oldestFirst.map((visit) => (
            <VisitLines key={visit.id} visit={visit} />
          ))}

          <BlankLines count={blankLines} />
        </table>
      </div>
    </section>
  );
}

// One visit = one <tbody>, with a table row for each line.
// The cost and the date are on the first line, and who added the visit is on the second.
function VisitLines({ visit }) {
  const { t, i18n } = useTranslation();

  return (
    <tbody className="visits-table__visit">
      {splitTreatment(visit.treatment).map((line, index) => (
        <tr key={index}>
          <td className="visits-table__cost">
            {index === 0 && formatMoney(visit.cost, i18n.language)}
          </td>
          <td className="visits-table__treatment" dir="auto">
            {line}
          </td>
          {index === 0 ? (
            // rowgroup: this date is the title of all the lines of the visit
            <th className="visits-table__date" scope="rowgroup">
              {formatSheetDate(visit.visit_date)}
            </th>
          ) : (
            <td className="visits-table__added-by" dir={i18n.dir()}>
              {index === 1 && t('addedBy', { name: visit.created_by_name })}
            </td>
          )}
        </tr>
      ))}
    </tbody>
  );
}

// aria-hidden: empty lines are only decoration, so screen readers skip them.
function BlankLines({ count }) {
  return (
    <tbody aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <tr key={index}>
          <td />
          <td />
          <td />
        </tr>
      ))}
    </tbody>
  );
}
