import { Router } from 'express';
import type { RoomService } from '../../../application/services/RoomService.js';
import type { CurrentUser } from '../currentUser.js';
import { requireText } from '../requestBody.js';
import { toRoomDetails, toRoomSummary } from '../roomResponse.js';
import { toUserResponse } from '../userResponse.js';

/** Every room route needs a logged-in user. */
export function createRoomRoutes(roomService: RoomService, currentUser: CurrentUser): Router {
  const router = Router();

  router.get('/', async (request, response) => {
    const user = await currentUser(request);
    const rooms = await roomService.listRooms(user.id);
    response.json({ rooms: rooms.map(toRoomSummary) });
  });

  router.post('/', async (request, response) => {
    const user = await currentUser(request);
    const name = requireText(request, 'name');
    const room = await roomService.createRoom(user.id, name);
    response.status(201).json({ room: toRoomSummary(room) });
  });

  router.get('/:roomId', async (request, response) => {
    const user = await currentUser(request);
    const details = await roomService.getRoom(user.id, request.params.roomId);
    response.json({ room: toRoomDetails(details, user.id) });
  });

  router.post('/:roomId/members', async (request, response) => {
    const user = await currentUser(request);
    const username = requireText(request, 'username');
    const member = await roomService.addMember(user.id, request.params.roomId, username);
    response.status(201).json({ member: toUserResponse(member) });
  });

  return router;
}
