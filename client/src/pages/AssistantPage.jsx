import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useOutletContext } from 'react-router';
import { Emblem } from '../components/Emblem.jsx';
import { Icon } from '../components/Icon.jsx';
import { PreparedCard } from '../components/PreparedCard.jsx';
import './AssistantPage.css';

// The questions on the empty page. key is a translation key. The names in the questions are patients
// of the demo data, and the last one is about the clinic documents.
const EXAMPLES = [
  { key: 'exampleBalance', icon: 'users' },
  { key: 'exampleTreatment', icon: 'users' },
  { key: 'examplePayments', icon: 'users' },
  { key: 'exampleDocuments', icon: 'search' },
];

// The user sees the questions, the answers, and what the assistant prepared. The other tool results,
// and the replies in which the model only asks for a tool, are hidden.
function isVisible(message) {
  if (message.role === 'user') return true;
  if (message.role === 'tool') return message.result.saved !== undefined; // only the prepare tools
  return message.toolCalls.length === 0;
}

// Did a later question prepare the same kind of record for the same patient? For example "20", and
// then "no, make it 25". The older card must not be saved too.
// Two cards from the same question are both kept, because the user asked for both.
function isReplaced(messages, index) {
  const { name, result } = messages[index];
  const laterMessages = messages.slice(index + 1);
  const nextQuestion = laterMessages.findIndex((message) => message.role === 'user');
  if (nextQuestion === -1) return false; // no later question

  return laterMessages
    .slice(nextQuestion)
    .some((message) => message.name === name && message.result.patient.id === result.patient.id);
}

function ChatMessage({ role, text }) {
  const { t } = useTranslation();

  return (
    <div className={`chat__message chat__message--${role}`}>
      {/* The colors show who wrote it, so screen readers need it as a text */}
      <span className="sr-only">{t(role === 'user' ? 'you' : 'assistant')}</span>
      {/* dir="auto": the text chooses its direction, because it can be in the other language */}
      <p dir="auto">{text}</p>
    </div>
  );
}

export function AssistantPage() {
  const { t } = useTranslation();
  // From AppLayout, which gives it to <Outlet />.
  const {
    messages,
    question,
    errorKey,
    isWaiting,
    ask,
    markSaved,
    startNew,
    onSessionExpired,
  } = useOutletContext();
  const [text, setText] = useState(''); // what the user is typing
  const pageRef = useRef(null);
  const isEmpty = messages.length === 0 && question === null;
  const visibleMessages = messages.filter(isVisible);

  // Goes down to the newest message, also when the user comes back from another page.
  useEffect(() => {
    if (!isEmpty) pageRef.current.scrollIntoView({ block: 'end' });
  }, [isEmpty, messages, question, errorKey]);

  function handleSubmit(event) {
    event.preventDefault(); // stops the browser from reloading the page
    if (isWaiting || !text.trim()) return;

    ask(text.trim());
    setText('');
  }

  // Enter sends the question, and Shift+Enter adds a line, as the textarea does by itself.
  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) handleSubmit(event);
  }

  return (
    <div className="assistant" ref={pageRef}>
      <div className="chat-header">
        <h1 className="page-title">{t('assistant')}</h1>
        {!isEmpty && (
          <button className="btn" type="button" onClick={startNew} disabled={isWaiting}>
            {t('newConversation')}
          </button>
        )}
      </div>

      {isEmpty && (
        <div className="chat-intro">
          <Emblem />
          <h2 className="chat-intro__title">{t('assistantGreeting')}</h2>
          <p className="chat-intro__text">{t('assistantIntro')}</p>
          <div className="chat-intro__examples">
            {EXAMPLES.map(({ key, icon }) => (
              <button className="chat-example" type="button" key={key} onClick={() => ask(t(key))}>
                <Icon name={icon} />
                {t(key)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* role="log": screen readers read each new message when it appears */}
      <div className="chat" role="log" aria-label={t('conversation')}>
        {/* The index is a safe key here, because messages are only added at the end */}
        {visibleMessages.map((message, index) =>
          message.role === 'tool' ? (
            <PreparedCard
              key={index}
              result={message.result}
              isReplaced={isReplaced(visibleMessages, index)}
              onSaved={(savedRecord) => markSaved(message.callId, savedRecord)}
              onSessionExpired={onSessionExpired}
            />
          ) : (
            <ChatMessage key={index} role={message.role} text={message.text} />
          ),
        )}
        {question !== null && <ChatMessage role="user" text={question} />}
        {isWaiting && <p className="chat__waiting">{t('assistantSearching')}</p>}
      </div>

      {errorKey && (
        <div className="chat-error">
          <p className="alert" role="alert">
            {t(errorKey)}
          </p>
          <button className="btn" type="button" onClick={() => ask(question)}>
            {t('retry')}
          </button>
        </div>
      )}

      <div className="chat-bottom">
        <form className="chat-form" onSubmit={handleSubmit}>
          {/* maxLength: the limit of the API */}
          <textarea
            className="chat-form__text"
            aria-label={t('yourQuestion')}
            placeholder={t('yourQuestion')}
            rows={1}
            maxLength={2000}
            dir="auto"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button className="btn btn--primary" type="submit" disabled={isWaiting}>
            {t('send')}
          </button>
        </form>
        <p className="chat-warning">{t('assistantWarning')}</p>
      </div>
    </div>
  );
}
