/** An error answered by the server, or the server not answering at all (status 0). */
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const UNREACHABLE = 'Cannot reach the server. Check your connection and try again.';
const UNEXPECTED = 'Something went wrong. Please try again later.';

/** What to tell the user about a failure: the server's words, never a page bug's. */
export const messageOf = (error) => (error instanceof ApiError ? error.message : UNEXPECTED);

async function call(method, path, body) {
  const request =
    body === undefined
      ? { method }
      : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  let response;
  try {
    response = await fetch(`/api${path}`, request);
  } catch {
    throw new ApiError(0, UNREACHABLE);
  }
  // An answer without a body, such as 204, reads as undefined.
  const data = await readJson(response);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error?.message ?? UNEXPECTED);
  }
  return data;
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

const roomPath = (roomId) => `/rooms/${encodeURIComponent(roomId)}`;

/** Every request the pages make. Each returns the part of the answer the page needs. */
export const api = {
  currentUser: async () => (await call('GET', '/auth/me')).user,
  register: (username, password) => call('POST', '/auth/register', { username, password }),
  logIn: async (username, password) =>
    (await call('POST', '/auth/login', { username, password })).user,
  logOut: () => call('POST', '/auth/logout'),
  listRooms: async () => (await call('GET', '/rooms')).rooms,
  createRoom: async (name) => (await call('POST', '/rooms', { name })).room,
  getRoom: async (roomId) => (await call('GET', roomPath(roomId))).room,
  addMember: (roomId, username) => call('POST', `${roomPath(roomId)}/members`, { username }),
  listMessages: async (roomId) => (await call('GET', `${roomPath(roomId)}/messages`)).messages,
  sendMessage: (roomId, text) => call('POST', `${roomPath(roomId)}/messages`, { text }),
  deleteMessage: (roomId, messageId) =>
    call('DELETE', `${roomPath(roomId)}/messages/${encodeURIComponent(messageId)}`),
};
