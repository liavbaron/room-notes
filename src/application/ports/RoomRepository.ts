import type { Room } from '../../domain/rooms/Room.js';

export interface RoomRepository {
  /** Stores a new room, or the changes to an existing one, such as a new member. */
  save(room: Room): Promise<void>;
  findById(id: string): Promise<Room | undefined>;
  /** Every room, in the order they were first saved. Who may see which is decided by the rooms. */
  findAll(): Promise<Room[]>;
}
