import { vi } from 'vitest';

// Used when a test does not choose an answer itself. After login the app always asks for the patients.
const DEFAULT_ANSWERS = {
  'GET /api/patients': { status: 200, body: { patients: [], total: 0, page: 1, pageSize: 24 } },
};

// Replaces fetch, so tests need no server. "answers" says what each request gets:
//   fakeApi({ 'GET /api/auth/me': { status: 401 } })
// Two special answers: 'offline' = the request fails without any answer, 'waiting' = no answer yet.
// An answer can also be a promise, so a test can choose when it arrives.
// Returns the fake fetch, so a test can check what was sent.
export function fakeApi(answers) {
  const fakeFetch = vi.fn(async (url, options) => {
    const request = `${options.method} ${url}`;
    const answer = await (answers[request] ?? DEFAULT_ANSWERS[request]);

    if (answer === 'offline') throw new TypeError('Failed to fetch'); // like the real fetch
    if (answer === 'waiting') return new Promise(() => {}); // a promise that never ends
    return new Response(answer.body ? JSON.stringify(answer.body) : null, {
      status: answer.status,
    });
  });

  vi.stubGlobal('fetch', fakeFetch);
  return fakeFetch;
}
