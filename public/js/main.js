import { api, messageOf } from './api.js';
import { setUpAuthView } from './authView.js';
import { byId, run } from './dom.js';
import { createRoomsView } from './roomsView.js';

const NOTICES = {
  'logged-out': 'You have logged out.',
  'session-ended': 'Your session has ended. Please log in again.',
};

/**
 * Leaving starts the page afresh, so nothing the user saw stays in it, and no
 * answer still on its way can show up for the next one.
 */
function leave(notice) {
  location.replace(`/?notice=${notice}`);
}

const roomsView = createRoomsView(() => leave('session-ended'));
setUpAuthView(showLoggedIn);

function show(loggedIn) {
  byId('auth-view').hidden = loggedIn;
  byId('rooms-view').hidden = !loggedIn;
  byId('session').hidden = !loggedIn;
}

function showLoggedOut(notice = '') {
  byId('auth-notice').textContent = notice;
  show(false);
}

async function showLoggedIn(user) {
  byId('current-user').textContent = user.username;
  show(true);
  await roomsView.load();
}

byId('log-out').addEventListener('click', () =>
  run(async () => {
    await api.logOut();
    leave('logged-out');
  }, byId('room-error')),
);

/** Opens the rooms if the browser is still logged in, and the log-in page if not. */
async function start() {
  const key = new URLSearchParams(location.search).get('notice');
  const notice = Object.hasOwn(NOTICES, key) ? NOTICES[key] : '';
  if (key !== null) {
    history.replaceState(null, '', '/');
  }
  try {
    await showLoggedIn(await api.currentUser());
  } catch (error) {
    showLoggedOut(error.status === 401 ? notice : messageOf(error));
  }
}

await start();
