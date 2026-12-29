import { api } from './api.js';
import { byId, element, onSubmit, run, whileBusy } from './dom.js';

/**
 * The rooms the user may enter, and the room that is open. The open room's id
 * is kept in the address, so reloading the page reopens it.
 */
export function createRoomsView(onSessionEnded) {
  let rooms = [];
  /** The room on the screen, which every action acts on. */
  let openRoomId;
  /**
   * The room the user asked for last. An answer for any other room is ignored,
   * so the page never shows one room while acting on another.
   */
  let wantedRoomId;
  const isShown = (roomId) => roomId === openRoomId && roomId === wantedRoomId;

  const roomError = byId('room-error');
  const messageForm = byId('message-form');
  const messageText = byId('message-text');

  const attempt = (action) => run(action, roomError, onSessionEnded);
  const handleForm = (form, action) => onSubmit(form, action, onSessionEnded);

  /**
   * Draws the answer only while `stillWanted()` holds. A failure that no longer
   * matters is dropped too, but an ended session always counts.
   */
  async function drawIf(stillWanted, request, render) {
    try {
      const answer = await request;
      if (stillWanted()) {
        render(answer);
      }
    } catch (error) {
      if (stillWanted() || error.status === 401) {
        throw error;
      }
    }
  }

  /** Loads the room list, then opens the room asked for, or the first one if it is not there. */
  function load(roomIdToOpen = location.hash.slice(1) || 'public') {
    wantedRoomId = roomIdToOpen;
    return attempt(async () => {
      rooms = await api.listRooms();
      if (wantedRoomId !== roomIdToOpen) {
        renderRoomList(); // The user opened another room meanwhile.
        return;
      }
      const known = rooms.some((room) => room.id === roomIdToOpen);
      await openRoom(known ? roomIdToOpen : rooms[0].id);
    });
  }

  async function openRoom(roomId) {
    wantedRoomId = roomId;
    await drawIf(
      () => roomId === wantedRoomId,
      Promise.all([api.getRoom(roomId), api.listMessages(roomId)]),
      ([room, messages]) => {
        openRoomId = roomId;
        history.replaceState(null, '', `#${roomId}`);
        for (const error of byId('room').querySelectorAll('.form-error')) {
          error.textContent = '';
        }
        renderRoomList();
        renderRoom(room);
        renderMessages(messages);
      },
    );
  }

  /** Reloads the open room's messages; a reload's failure shows in the room, not in a form. */
  function reloadMessages() {
    const roomId = openRoomId;
    return attempt(() => drawIf(() => isShown(roomId), api.listMessages(roomId), renderMessages));
  }

  function renderRoomList() {
    byId('room-list').replaceChildren(
      ...rooms.map((room) => {
        const button = element('button', { type: 'button', class: 'room-link' }, [
          element('span', { class: 'room-link-name', text: room.name, dir: 'auto' }),
          element('span', { class: 'room-type', text: room.type }),
        ]);
        if (room.id === openRoomId) {
          button.setAttribute('aria-current', 'true');
        }
        button.addEventListener('click', () => attempt(() => openRoom(room.id)));
        return element('li', {}, [button]);
      }),
    );
  }

  function renderRoom(room) {
    byId('room-name').textContent = room.name;
    // A room that lists no members has nothing to show here.
    byId('members').hidden = room.members.length === 0;
    byId('add-member-form').hidden = !room.canAddMembers;
    byId('message-form').hidden = false;
    byId('member-list').replaceChildren(
      ...room.members.map((member) => element('li', { text: member.username })),
    );
  }

  function renderMessages(messages) {
    const list = byId('message-list');
    if (messages.length === 0) {
      list.replaceChildren(element('li', { class: 'empty', text: 'No messages yet.' }));
      return;
    }
    list.replaceChildren(...messages.map(messageItem));
    list.scrollTop = list.scrollHeight;
  }

  function messageItem(message) {
    return element('li', { class: 'message' }, [
      element('div', { class: 'message-meta' }, [
        element('span', { class: 'author', text: message.author.username }),
        element('time', { datetime: message.sentAt, text: formatTime(message.sentAt) }),
        ...(message.canDelete ? [deleteButton(message)] : []),
      ]),
      element('p', { class: 'message-text', dir: 'auto', text: message.text }),
    ]);
  }

  function deleteButton(message) {
    const button = element('button', { type: 'button', class: 'link', text: 'Delete' });
    button.addEventListener('click', () =>
      whileBusy(button, () =>
        attempt(async () => {
          await api.deleteMessage(openRoomId, message.id);
          button.closest('.message').remove();
          await reloadMessages();
        }),
      ),
    );
    return button;
  }

  handleForm(byId('create-room-form'), async (fields) => {
    const room = await api.createRoom(fields.get('name'));
    byId('create-room-form').reset();
    await load(room.id);
  });

  handleForm(byId('add-member-form'), async (fields) => {
    const roomId = openRoomId;
    await api.addMember(roomId, fields.get('username'));
    byId('add-member-form').reset();
    await drawIf(() => isShown(roomId), api.getRoom(roomId), renderRoom);
  });

  handleForm(messageForm, async (fields) => {
    const text = fields.get('text');
    await api.sendMessage(openRoomId, text);
    // Clears the box only if it still holds what was sent, not what was typed meanwhile.
    if (messageText.value === text) {
      messageForm.reset();
    }
    await reloadMessages();
  });

  // With a keyboard, Enter sends and Shift+Enter starts a new line. A touch keyboard
  // has no Shift+Enter, so there Enter starts a new line and the Send button sends.
  const enterSends = matchMedia('(pointer: fine)').matches;
  messageText.addEventListener('keydown', (event) => {
    // Safari ends a word typed with an input method by an Enter whose keyCode is 229.
    const composing = event.isComposing || event.keyCode === 229;
    if (enterSends && event.key === 'Enter' && !event.shiftKey && !composing) {
      event.preventDefault();
      messageForm.requestSubmit();
    }
  });

  byId('refresh').addEventListener('click', () => load(openRoomId));

  // A room address typed or followed in the same tab opens that room, once logged in.
  addEventListener('hashchange', () => {
    const roomId = location.hash.slice(1);
    if (openRoomId && roomId && roomId !== openRoomId) {
      load(roomId);
    }
  });

  return { load };
}

const timeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' });

function formatTime(isoTime) {
  return timeFormat.format(new Date(isoTime));
}
