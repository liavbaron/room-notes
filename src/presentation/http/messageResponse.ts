import type { MessageWithAuthor } from '../../application/services/MessageService.js';
import { toUserResponse, type UserResponse } from './userResponse.js';

export interface MessageResponse {
  id: string;
  text: string;
  /** ISO 8601, in UTC. */
  sentAt: string;
  author: UserResponse;
  /** Whether the user who asked may delete it, so a page knows whether to offer it. */
  canDelete: boolean;
}

export function toMessageResponse(
  { message, author }: MessageWithAuthor,
  viewerId: string,
): MessageResponse {
  return {
    id: message.id,
    text: message.text.value,
    sentAt: message.sentAt.toISOString(),
    author: toUserResponse(author),
    canDelete: message.canBeDeletedBy(viewerId),
  };
}
