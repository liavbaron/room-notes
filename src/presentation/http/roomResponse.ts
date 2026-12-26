import type { RoomDetails } from '../../application/services/RoomService.js';
import type { Room, RoomType } from '../../domain/rooms/Room.js';
import { toUserResponse, type UserResponse } from './userResponse.js';

export interface RoomSummaryResponse {
  id: string;
  name: string;
  type: RoomType;
}

export interface RoomDetailsResponse extends RoomSummaryResponse {
  /** Whether the user who asked may add members, so a page knows whether to offer it. */
  canAddMembers: boolean;
  members: UserResponse[];
}

export function toRoomSummary(room: Room): RoomSummaryResponse {
  return { id: room.id, name: room.name.value, type: room.type };
}

export function toRoomDetails(
  { room, members }: RoomDetails,
  viewerId: string,
): RoomDetailsResponse {
  return {
    ...toRoomSummary(room),
    canAddMembers: room.canAddMembers(viewerId),
    members: members.map(toUserResponse),
  };
}
