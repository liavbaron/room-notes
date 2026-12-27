import { Router } from 'express';
import type { MessageService } from '../../../application/services/MessageService.js';
import type { CurrentUser } from '../currentUser.js';
import { toMessageResponse } from '../messageResponse.js';
import { requireText } from '../requestBody.js';

/** The messages of a room. Every route needs a logged-in user who may enter the room. */
export function createMessageRoutes(
  messageService: MessageService,
  currentUser: CurrentUser,
): Router {
  const router = Router();

  router.get('/:roomId/messages', async (request, response) => {
    const user = await currentUser(request);
    const messages = await messageService.listMessages(user.id, request.params.roomId);
    response.json({ messages: messages.map((each) => toMessageResponse(each, user.id)) });
  });

  router.post('/:roomId/messages', async (request, response) => {
    const user = await currentUser(request);
    const text = requireText(request, 'text');
    const message = await messageService.postMessage(user.id, request.params.roomId, text);
    response.status(201).json({ message: toMessageResponse({ message, author: user }, user.id) });
  });

  router.delete('/:roomId/messages/:messageId', async (request, response) => {
    const user = await currentUser(request);
    const { roomId, messageId } = request.params;
    await messageService.deleteMessage(user.id, roomId, messageId);
    response.status(204).end();
  });

  return router;
}
