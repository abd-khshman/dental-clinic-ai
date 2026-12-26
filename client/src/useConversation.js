import { useState } from 'react';
import { sendRequest } from './api.js';

// Returns the translation key of the message for a failed question.
function getErrorKey(status) {
  if (status === 503) return 'assistantBusy';
  if (status === 403) return 'assistantNotInCountry';
  // The page checks the question itself, so these two mean that the conversation is too long.
  if (status === 400 || status === 413) return 'conversationTooLong';
  return 'serverError';
}

// The result of a prepare tool, after the user saved it. The user may have changed the values in the
// form, so they are taken from the saved record, but only the fields that the model already knows.
function getSavedResult(result, savedRecord) {
  const kind = result.visit ? 'visit' : 'payment';
  const values = {};
  for (const name of Object.keys(result[kind])) {
    values[name] = savedRecord[name];
  }
  return { ...result, saved: true, [kind]: values };
}

// The conversation with the AI assistant. AppLayout uses it, not AssistantPage, so the conversation
// stays when the user opens another page, and disappears by itself at logout.
export function useConversation({ onSessionExpired }) {
  // What was asked and answered. The server saves nothing, so all of it is sent with each question.
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState(null); // waiting for its answer, or failed
  const [errorKey, setErrorKey] = useState(''); // why the question failed

  async function ask(text) {
    const newQuestion = { role: 'user', text };
    setQuestion(text);
    setErrorKey('');

    try {
      const data = await sendRequest('POST', '/assistant', { messages: [...messages, newQuestion] });
      // current, not messages: the user may have saved a prepared payment while waiting,
      // and the old messages would show its button again.
      setMessages((current) => [...current, newQuestion, ...data.messages]);
      setQuestion(null);
    } catch (error) {
      if (error.status === 401) return onSessionExpired();
      setErrorKey(getErrorKey(error.status)); // the question stays, so the user can try again
    }
  }

  // Marks a prepared visit or payment as saved, so its button disappears and the model knows about it.
  function markSaved(callId, savedRecord) {
    setMessages((current) =>
      current.map((message) =>
        message.callId === callId
          ? { ...message, result: getSavedResult(message.result, savedRecord) }
          : message,
      ),
    );
  }

  function startNew() {
    setMessages([]);
    setQuestion(null);
    setErrorKey('');
  }

  const isWaiting = question !== null && !errorKey;
  return { messages, question, errorKey, isWaiting, ask, markSaved, startNew };
}
