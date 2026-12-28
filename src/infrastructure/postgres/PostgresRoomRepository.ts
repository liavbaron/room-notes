import type { RoomRepository } from '../../application/ports/RoomRepository.js';
import { PrivateRoom } from '../../domain/rooms/PrivateRoom.js';
import { PublicRoom } from '../../domain/rooms/PublicRoom.js';
import type { Room, RoomType } from '../../domain/rooms/Room.js';
import { RoomName } from '../../domain/rooms/RoomName.js';
import type { SqlDatabase } from './SqlDatabase.js';
import { couldBeStored } from './storableText.js';

interface RoomRow {
  id: string;
  type: RoomType;
  name: string;
  owner_id: string | null;
  member_ids: string[];
}

/** Each room with its members, in the order they were added. */
const SELECT_ROOMS = `
  SELECT id, type, name, owner_id,
    ARRAY(SELECT user_id FROM room_members WHERE room_id = rooms.id ORDER BY position) AS member_ids
  FROM rooms`;

/** How each kind of room is rebuilt from its row. Storage turns rows back into rooms, so it must know them. */
const REBUILD: Record<RoomType, (row: RoomRow) => Room> = {
  public: () => new PublicRoom(),
  private: (row) =>
    new PrivateRoom(
      row.id,
      RoomName.from(row.name),
      row.owner_id ?? missingOwner(row),
      row.member_ids,
    ),
};

function missingOwner({ id }: RoomRow): never {
  throw new Error(`Private room ${id} has no creator: the stored data is inconsistent`);
}

const toRoom = (row: RoomRow) => REBUILD[row.type](row);

export class PostgresRoomRepository implements RoomRepository {
  constructor(private readonly database: SqlDatabase) {}

  async save(room: Room): Promise<void> {
    await this.database.query(
      `INSERT INTO rooms (id, type, name, owner_id) VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO NOTHING`,
      [room.id, room.type, room.name.value, room.ownerId],
    );
    // The domain only ever adds members, so saving inserts the new ones.
    await this.database.query(
      `INSERT INTO room_members (room_id, user_id)
       SELECT $1, member FROM unnest($2::text[]) WITH ORDINALITY AS added (member, n) ORDER BY n
       ON CONFLICT DO NOTHING`,
      [room.id, room.memberIds],
    );
  }

  async findById(id: string): Promise<Room | undefined> {
    if (!couldBeStored(id)) {
      return undefined;
    }
    const [row] = await this.database.query<RoomRow>(`${SELECT_ROOMS} WHERE id = $1`, [id]);
    return row && toRoom(row);
  }

  async findAll(): Promise<Room[]> {
    const rows = await this.database.query<RoomRow>(`${SELECT_ROOMS} ORDER BY position`);
    return rows.map(toRoom);
  }
}
