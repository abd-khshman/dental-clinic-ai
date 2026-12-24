import { vi } from 'vitest';

// Replaces fetch, so tests need no server. "answers" says what each request gets:
//   fakeApi({ 'GET /api/auth/me': { status: 401 } })
// The special answer 'offline' means the request fails without any answer.
// Returns the fake fetch, so a test can check what was sent.
export function fakeApi(answers) {
  const fakeFetch = vi.fn(async (url, options) => {
    const answer = answers[`${options.method} ${url}`];

    if (answer === 'offline') throw new TypeError('Failed to fetch'); // like the real fetch
    return new Response(answer.body ? JSON.stringify(answer.body) : null, {
      status: answer.status,
    });
  });

  vi.stubGlobal('fetch', fakeFetch);
  return fakeFetch;
}
