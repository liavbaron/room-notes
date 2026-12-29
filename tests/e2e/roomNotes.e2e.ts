import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';

import { PASSWORD } from '../support/accounts.js';

/** Every test registers its own users, since all of them share one server and its public room. */
let counter = 0;
function uniqueName(name: string): string {
  counter += 1;
  return `${name}_${test.info().workerIndex}_${Date.now().toString(36)}${counter}`;
}

async function register(page: Page, username: string): Promise<void> {
  await page.goto('/');
  const form = page.locator('#register-form');
  await form.getByLabel('Username').fill(username);
  await form.getByLabel('Password').fill(PASSWORD);
  await form.getByRole('button', { name: 'Create the account' }).click();
  await expect(page.locator('#current-user')).toHaveText(username);
}

const openBrowsers: BrowserContext[] = [];
test.afterEach(async () => {
  await Promise.all(openBrowsers.splice(0).map((context) => context.close()));
});

/** A new browser, with its own cookies, of a user who has just registered. */
async function newUser(browser: Browser, name: string): Promise<{ page: Page; username: string }> {
  const context = await browser.newContext();
  openBrowsers.push(context);
  const page = await context.newPage();
  const username = uniqueName(name);
  await register(page, username);
  return { page, username };
}

async function submit(page: Page, text: string): Promise<void> {
  await messageBox(page).fill(text);
  await page.getByRole('button', { name: 'Send' }).click();
}

/** Sends a message, and waits until the box is empty again, as it is once the message is sent. */
async function send(page: Page, text: string): Promise<void> {
  await submit(page, text);
  await expect(messageBox(page)).toHaveValue('');
}

async function createRoom(page: Page, name: string): Promise<void> {
  await page.getByLabel('New private room').fill(name);
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.locator('#room-name')).toHaveText(name);
}

/** Lets the page handle the answers that have just arrived. */
const settle = (page: Page) => page.evaluate(() => new Promise(requestAnimationFrame));

const messageBox = (page: Page) => page.getByLabel('Message', { exact: true });
const messages = (page: Page) => page.locator('#message-list .message');
const messageWith = (page: Page, text: string) =>
  messages(page).filter({ has: page.locator('.message-text', { hasText: text }) });
const direction = (locator: Locator) =>
  locator.evaluate((shown) => getComputedStyle(shown).direction);

test('two users share a private room, from creating it to deleting a message', async ({
  browser,
}) => {
  const liav = await newUser(browser, 'liav');
  const dana = await newUser(browser, 'dana');

  await expect(liav.page.locator('#room-name')).toHaveText('Public room');
  await createRoom(liav.page, 'קבוצת לימוד');

  await liav.page.getByLabel('Add a member by username').fill(dana.username);
  await liav.page.getByRole('button', { name: 'Add' }).click();
  await expect(liav.page.locator('#member-list li')).toHaveText([liav.username, dana.username]);

  await send(liav.page, 'שלום דנה, ברוכה הבאה');
  await send(liav.page, 'A message to delete');
  await expect(messages(liav.page)).toHaveCount(2);

  await dana.page.getByRole('button', { name: 'Refresh' }).click();
  await dana.page.getByRole('button', { name: /קבוצת לימוד/ }).click();
  await expect(messageWith(dana.page, 'שלום דנה')).toContainText(liav.username);
  await expect(dana.page.locator('#add-member-form')).toBeHidden();
  await expect(
    messageWith(dana.page, 'שלום דנה').getByRole('button', { name: 'Delete' }),
  ).toHaveCount(0);
  await send(dana.page, 'תודה! Thanks');
  await expect(messageWith(dana.page, 'תודה! Thanks')).toContainText(dana.username);

  await messageWith(liav.page, 'A message to delete')
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(messageWith(liav.page, 'A message to delete')).toHaveCount(0);
  await liav.page.getByRole('button', { name: 'Refresh' }).click();
  await expect(messages(liav.page).locator('.message-text')).toHaveText([
    'שלום דנה, ברוכה הבאה',
    'תודה! Thanks',
  ]);

  await liav.page.getByRole('button', { name: 'Log out' }).click();
  await expect(liav.page.locator('#auth-notice')).toHaveText('You have logged out.');
  await expect(liav.page.locator('#log-in-form')).toBeVisible();
});

test('shows text that looks like HTML exactly as written, and never runs it', async ({
  browser,
}) => {
  const { page, username } = await newUser(browser, 'mallory');
  const attack = `<img src=x onerror="document.title='${username}'"><script>document.title='hacked'</script>`;

  await send(page, attack);
  await createRoom(page, '<b>bold</b> room');

  await page.getByRole('button', { name: /Public room/ }).click();
  await expect(messageWith(page, username).locator('.message-text')).toHaveText(attack);
  await expect(page.locator('#message-list img, #message-list script')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /<b>bold<\/b> room/ })).toBeVisible();
  await expect(page.locator('#room-list b')).toHaveCount(0);
  await expect(page).toHaveTitle('Room Notes');
});

test('shows Hebrew from right to left and English from left to right', async ({ browser }) => {
  const { page } = await newUser(browser, 'noa');

  await send(page, 'שלום לכולם, מה שלומכם?');
  await send(page, 'Hello everyone, how are you?');
  await send(page, 'הפגישה ב-10:00 ב-Zoom');

  expect(await direction(messageWith(page, 'שלום לכולם').locator('.message-text'))).toBe('rtl');
  expect(await direction(messageWith(page, 'Hello everyone').locator('.message-text'))).toBe('ltr');
  expect(await direction(messageWith(page, 'הפגישה ב-10:00').locator('.message-text'))).toBe('rtl');
  await messageBox(page).fill('עברית');
  expect(await direction(messageBox(page))).toBe('rtl');
});

test('tells the user when the spam limit refuses a message', async ({ browser }) => {
  const { page } = await newUser(browser, 'omer');

  for (let index = 1; index <= 10; index += 1) {
    await send(page, `message number ${index}`);
    await expect(messageWith(page, `message number ${index}`)).toHaveCount(1);
  }
  await submit(page, 'one too many');

  await expect(page.locator('#message-form .form-error')).toContainText(
    'You sent 10 messages in a row within a minute.',
  );
  await expect(messageBox(page)).toHaveValue('one too many');
  await expect(messageWith(page, 'one too many')).toHaveCount(0);
});

test('explains a failed log-in and a taken username', async ({ browser }) => {
  const { page, username } = await newUser(browser, 'maya');
  await page.getByRole('button', { name: 'Log out' }).click();

  const logIn = page.locator('#log-in-form');
  await logIn.getByLabel('Username').fill(username);
  await logIn.getByLabel('Password').fill('wrong-password');
  await logIn.getByRole('button', { name: 'Log in' }).click();
  await expect(logIn.locator('.form-error')).toHaveText('Wrong username or password.');

  const registerForm = page.locator('#register-form');
  await registerForm.getByLabel('Username').fill(username.toUpperCase());
  await registerForm.getByLabel('Password').fill(PASSWORD);
  await registerForm.getByRole('button', { name: 'Create the account' }).click();
  await expect(registerForm.locator('.form-error')).toHaveText('This username is already taken.');
});

test('stays logged in on the same room after a reload, until the session ends', async ({
  browser,
}) => {
  const { page, username } = await newUser(browser, 'tal');
  await createRoom(page, 'My notes');

  await page.reload();
  await expect(page.locator('#current-user')).toHaveText(username);
  await expect(page.locator('#room-name')).toHaveText('My notes');

  await page.context().clearCookies();
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.locator('#auth-notice')).toHaveText(
    'Your session has ended. Please log in again.',
  );
});

test.describe('when the network is slow or fails', () => {
  test('keeps the open room when another one fails to open', async ({ browser }) => {
    const { page } = await newUser(browser, 'ido');
    await createRoom(page, 'Private notes');
    await page.route('**/api/rooms/public', (route) => route.abort());

    await page.getByRole('button', { name: /Public room/ }).click();
    await expect(page.locator('#room-error')).toHaveText(/Cannot reach the server/);
    await expect(page.locator('#room-name')).toHaveText('Private notes');
    await send(page, 'a private thought');

    await page.unroute('**/api/rooms/public');
    await page.getByRole('button', { name: /Public room/ }).click();
    await expect(page.locator('#room-name')).toHaveText('Public room');
    await expect(messageWith(page, 'a private thought')).toHaveCount(0);
  });

  test('shows the room asked for last, even when an earlier one answers later', async ({
    browser,
  }) => {
    const { page } = await newUser(browser, 'gal');
    await createRoom(page, 'Slow room');
    const slowRoomId = new URL(page.url()).hash.slice(1);
    await page.getByRole('button', { name: /Public room/ }).click();
    await page.route(`**/api/rooms/${slowRoomId}**`, async (route) => {
      await delay(500);
      await route.continue();
    });
    const slowAnswers = Promise.all([
      page.waitForResponse((response) => response.url().endsWith(`/rooms/${slowRoomId}`)),
      page.waitForResponse((response) => response.url().endsWith(`/${slowRoomId}/messages`)),
    ]);

    await page.getByRole('button', { name: /Slow room/ }).click();
    await page.getByRole('button', { name: /Public room/ }).click();
    await expect(page.locator('#room-name')).toHaveText('Public room');
    await slowAnswers;
    await settle(page);

    await expect(page.locator('#room-name')).toHaveText('Public room');
    await expect(page).toHaveURL(/#public$/);
  });

  test('keeps a reload from the room left from drawing over the room opened', async ({
    browser,
  }) => {
    const { page } = await newUser(browser, 'noa');
    await createRoom(page, 'Quiet room');
    await page.getByRole('button', { name: /Public room/ }).click();
    await expect(page.locator('#room-name')).toHaveText('Public room');
    await page.route('**/api/rooms/public/messages', async (route) => {
      if (route.request().method() === 'GET') {
        await delay(500);
      }
      await route.continue();
    });
    const slowReload = page.waitForResponse(
      (response) =>
        response.url().endsWith('/public/messages') && response.request().method() === 'GET',
    );

    await submit(page, 'sent while leaving');
    await page.getByRole('button', { name: /Quiet room/ }).click();
    await expect(page.locator('#room-name')).toHaveText('Quiet room');
    await slowReload;
    await settle(page);

    await expect(page.locator('#room-name')).toHaveText('Quiet room');
    await expect(messageWith(page, 'sent while leaving')).toHaveCount(0);
  });

  test('keeps the room opened during a slow Refresh', async ({ browser }) => {
    const { page } = await newUser(browser, 'yael');
    await createRoom(page, 'Chosen room');
    await page.getByRole('button', { name: /Public room/ }).click();
    await expect(page.locator('#room-name')).toHaveText('Public room');
    await page.route('**/api/rooms', async (route) => {
      await delay(500);
      await route.continue();
    });
    const slowList = page.waitForResponse((response) => response.url().endsWith('/api/rooms'));

    await page.getByRole('button', { name: 'Refresh' }).click();
    await page.getByRole('button', { name: /Chosen room/ }).click();
    await expect(page.locator('#room-name')).toHaveText('Chosen room');
    await slowList;
    await settle(page);

    await expect(page.locator('#room-name')).toHaveText('Chosen room');
    await expect(page).not.toHaveURL(/#public$/);
  });

  test('sends a message once, even when Enter is pressed twice', async ({ browser }) => {
    const { page } = await newUser(browser, 'roni');
    await createRoom(page, 'Once');
    await page.route('**/messages', async (route) => {
      if (route.request().method() === 'POST') {
        await delay(300);
      }
      await route.continue();
    });

    await messageBox(page).fill('only once');
    await messageBox(page).press('Enter');
    await messageBox(page).press('Enter');

    await expect(messageBox(page)).toHaveValue('');
    await expect(messageWith(page, 'only once')).toHaveCount(1);
  });

  test('leaves nothing of the previous user in the page after logging out', async ({ browser }) => {
    const { page } = await newUser(browser, 'alice');
    await createRoom(page, 'Secret diary');
    await send(page, 'my secret');

    await page.getByRole('button', { name: 'Log out' }).click();

    await expect(page.locator('#auth-notice')).toHaveText('You have logged out.');
    await expect(page.locator('#rooms-view')).toBeHidden();
    expect(await page.locator('#rooms-view').textContent()).not.toMatch(/Secret diary|my secret/);
    expect(page.url()).not.toContain('#');
  });
});
