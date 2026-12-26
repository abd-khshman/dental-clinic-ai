import { useTranslation } from 'react-i18next';
import { formatMoney } from '../format.js';
import { Emblem } from './Emblem.jsx';
import { Icon } from './Icon.jsx';
import './VisitsSheet.css';

const MIN_LINES = 14; // a sheet with few visits still looks like a full page
const MIN_BLANK_LINES = 2; // a long sheet still ends with empty lines

// "2026-03-24" -> "24.3.2026", as the date is written on the paper sheet.
export function formatSheetDate(date) {
  return date.split('-').map(Number).reverse().join('.'); // Number: "03" becomes 3
}

// Each line of the treatment is on its own line of the sheet.
// At least two lines, because the second one also has the buttons and who added the visit.
function splitTreatment(treatment) {
  const lines = treatment.split('\n');
  return lines.length === 1 ? [lines[0], ''] : lines;
}

// All the visits of the patient, on a lined sheet like the paper one at the clinic.
// onEdit and onDelete receive the visit whose button was pressed.
// Without onDelete there are no delete buttons, because only the doctor can delete.
export function VisitsSheet({ patient, visits, onAdd, onEdit, onDelete }) {
  const { t } = useTranslation();

  // The API returns the newest first, and the sheet starts with the oldest.
  // toReversed returns a new array, because React data must not be changed in place.
  const oldestFirst = visits.toReversed();

  let usedLines = 0;
  for (const visit of visits) usedLines += splitTreatment(visit.treatment).length;
  const blankLines = Math.max(MIN_BLANK_LINES, MIN_LINES - usedLines);

  return (
    <section>
      <div className="section-head">
        <h2 className="section-title">{t('visits')}</h2>
        <button className="btn btn--primary btn--with-icon btn--add" type="button" onClick={onAdd}>
          <Icon name="plus" />
          {t('addVisit')}
        </button>
      </div>

      <div className="visits-sheet">
        <div className="visits-sheet__head">
          <Emblem />
          <p className="visits-sheet__clinic">{t('clinicName')}</p>
        </div>

        <dl className="sheet-fields">
          <SheetField title={t('fileNumber')}>
            <span className="sheet-fields__number" dir="ltr">
              {patient.file_number}
            </span>
          </SheetField>
          <SheetField title={t('patientName')}>{patient.full_name}</SheetField>
          <SheetField title={t('phoneNumber')}>{patient.phone ?? t('none')}</SheetField>
          <SheetField title={t('medicalStatus')}>{patient.medical_notes ?? t('none')}</SheetField>
        </dl>

        {/* dir="rtl" in both languages, so the columns stay in the same places as on the paper */}
        <table className="visits-table" dir="rtl">
          <thead>
            <tr>
              <th className="visits-table__cost" scope="col">
                {t('cost')}
              </th>
              <th scope="col">{t('treatment')}</th>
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
            <VisitLines key={visit.id} visit={visit} onEdit={onEdit} onDelete={onDelete} />
          ))}

          <BlankLines count={blankLines} />
        </table>
      </div>
    </section>
  );
}

// One line above the table: a title, and what is written on the line beside it.
// bdi: the text chooses its own direction, but stays beside its title.
function SheetField({ title, children }) {
  return (
    <div className="sheet-fields__line">
      <dt>{title}</dt>
      <dd>
        <bdi>{children}</bdi>
      </dd>
    </div>
  );
}

// One visit = one <tbody>, with a table row for each line.
// The first line has the cost and the date. The second has the buttons and who added the visit.
function VisitLines({ visit, onEdit, onDelete }) {
  const { t, i18n } = useTranslation();
  const date = formatSheetDate(visit.visit_date);

  return (
    <tbody className="visits-table__visit">
      {splitTreatment(visit.treatment).map((line, index) => (
        <tr key={index}>
          {index === 0 ? (
            <td className="visits-table__cost">{formatMoney(visit.cost, i18n.language)}</td>
          ) : (
            <td className="visits-table__tools">
              {/* The date is in the labels, so screen readers can tell the buttons apart */}
              {index === 1 && (
                <button
                  className="icon-btn"
                  type="button"
                  aria-label={t('editVisitOf', { date })}
                  onClick={() => onEdit(visit)}
                >
                  <Icon name="edit" />
                </button>
              )}
              {index === 1 && onDelete && (
                <button
                  className="icon-btn icon-btn--danger"
                  type="button"
                  aria-label={t('deleteVisitOf', { date })}
                  onClick={() => onDelete(visit)}
                >
                  <Icon name="trash" />
                </button>
              )}
            </td>
          )}
          <td className="visits-table__treatment" dir="auto">
            {line}
          </td>
          {index === 0 ? (
            // rowgroup: this date is the title of all the lines of the visit
            <th className="visits-table__date" scope="rowgroup">
              {date}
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
