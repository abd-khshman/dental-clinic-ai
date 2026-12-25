const MAX_RETRIES = 3; // so 4 attempts in total
const FIRST_WAIT_MS = 1000;

// Works like fetch, but tries again when the problem may go away by itself.
// After the last attempt it returns the failed response, or throws the network error, as fetch does.
export async function fetchWithRetry(url, options) {
  for (let retries = 0; ; retries++) {
    const isLastAttempt = retries === MAX_RETRIES;

    try {
      const response = await fetch(url, options);
      if (isLastAttempt || !isTemporary(response.status)) {
        return response;
      }
    } catch (error) {
      // fetch throws when there is no connection, or when the time in options.signal has ended.
      if (isLastAttempt || error.name === 'TimeoutError') {
        throw error;
      }
    }

    await wait(getWaitMs(retries));
  }
}

// 408 = the request took too long, 429 = too many requests, 5xx = a problem on their side.
// Other errors, such as a wrong key, would fail again in the same way.
function isTemporary(status) {
  return status === 408 || status === 429 || status >= 500;
}

// 1, 2, then 4 seconds. Up to a quarter is added at random,
// so that requests which failed together do not all come back together.
function getWaitMs(retries) {
  const waitMs = FIRST_WAIT_MS * 2 ** retries;
  return waitMs + Math.random() * waitMs * 0.25;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
