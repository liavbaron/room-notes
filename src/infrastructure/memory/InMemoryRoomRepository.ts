import type { RoomRepository } from '../../application/ports/RoomRepository.js';
import type { Room } from '../../domain/rooms/Room.js';

export class InMemoryRoomRepository implements RoomRepository {
  private readonly byId = new Map<string, Room>();

  async save(room: Room): Promise<void> {
    this.byId.set(room.id, room);
  }

  async findById(id: string): Promise<Room | undefined> {
    return this.byId.get(id);
  }

  async findAll(): Promise<Room[]> {
    return [...this.byId.values()];
  }
}
