// Sends a request to our API and returns the JSON answer.
// The browser adds the login cookie by itself, because the page and /api have the same address.
export async function sendRequest(method, path, body) {
  const options = { method };
  if (body) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`/api${path}`, options);

  // fetch only fails by itself when there is no answer at all. A 401 or 500 is still an answer,
  // so we turn it into an error here. The status tells the page which message to show.
  if (!response.ok) {
    const error = new Error(`${method} ${path} failed with ${response.status}`);
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return null; // success, with nothing to read
  return response.json();
}
