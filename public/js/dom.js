import { messageOf } from './api.js';

/**
 * Creates an element. Its text is always set as text and never as HTML, so
 * whatever a user writes is shown exactly as written and cannot run as code.
 */
export function element(tag, { text, ...attributes } = {}, children = []) {
  const created = document.createElement(tag);
  if (text !== undefined) {
    created.textContent = text;
  }
  for (const [name, value] of Object.entries(attributes)) {
    created.setAttribute(name, value);
  }
  created.append(...children);
  return created;
}

export const byId = (id) => document.getElementById(id);

/**
 * Runs an action that talks to the server, and shows its failure in `errorTarget`.
 * When the session has ended, `onSessionEnded` takes over instead.
 */
export async function run(action, errorTarget, onSessionEnded) {
  errorTarget.textContent = '';
  try {
    await action();
  } catch (error) {
    if (error.status === 401 && onSessionEnded) {
      onSessionEnded();
      return;
    }
    errorTarget.textContent = messageOf(error);
  }
}

/** Disables the button while the action runs, and ignores clicks that come meanwhile. */
export async function whileBusy(button, action) {
  if (button.disabled) {
    return;
  }
  button.disabled = true;
  try {
    await action();
  } finally {
    button.disabled = false;
  }
}

/** Handles a form: it is busy while the action runs, and a failure is shown in the form. */
export function onSubmit(form, action, onSessionEnded) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    // Enter calls requestSubmit(), which a disabled button does not stop, so the busy check does.
    return whileBusy(form.querySelector('button[type="submit"]'), () =>
      run(() => action(new FormData(form)), form.querySelector('.form-error'), onSessionEnded),
    );
  });
}
