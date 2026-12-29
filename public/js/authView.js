import { api, ApiError } from './api.js';
import { byId, onSubmit } from './dom.js';

/** The log-in and registration forms. A new account is logged in right away. */
export function setUpAuthView(onLoggedIn) {
  const logInForm = byId('log-in-form');
  const registerForm = byId('register-form');

  onSubmit(logInForm, async (fields) => {
    const user = await api.logIn(fields.get('username'), fields.get('password'));
    logInForm.reset();
    await onLoggedIn(user);
  });

  onSubmit(registerForm, async (fields) => {
    const username = fields.get('username');
    const password = fields.get('password');
    await api.register(username, password);
    registerForm.reset();
    let user;
    try {
      user = await api.logIn(username, password);
    } catch (error) {
      throw new ApiError(
        error.status,
        'Your account is ready, but logging in failed. Please log in.',
      );
    }
    await onLoggedIn(user);
  });
}
