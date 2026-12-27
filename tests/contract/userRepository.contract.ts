import { beforeEach, describe, expect, it } from 'vitest';
import type { UserRepository } from '../../src/application/ports/UserRepository.js';
import { User } from '../../src/domain/users/User.js';
import { Username } from '../../src/domain/users/Username.js';
import { UsernameTakenError } from '../../src/domain/users/UsernameTakenError.js';

/**
 * What every UserRepository must do. Each implementation runs this same suite,
 * so replacing the database cannot change how the application behaves.
 */
export function describeUserRepository(
  name: string,
  createRepository: () => Promise<UserRepository>,
): void {
  describe(`${name} user repository`, () => {
    let users: UserRepository;

    beforeEach(async () => {
      users = await createRepository();
    });

    function user(id: string, username: string): User {
      return new User(id, Username.from(username), `hash-of-${id}`);
    }

    it('finds a stored user by id and by username', async () => {
      const liav = user('id-1', 'liav');
      await users.add(liav);

      expect(await users.findById('id-1')).toEqual(liav);
      expect(await users.findByUsername(Username.from('liav'))).toEqual(liav);
    });

    it('finds several users by id, in the order asked, skipping unknown ids', async () => {
      const liav = user('id-1', 'liav');
      const dana = user('id-2', 'dana');
      await users.add(liav);
      await users.add(dana);

      expect(await users.findByIds(['id-2', 'nobody', 'id-1'])).toEqual([dana, liav]);
      expect(await users.findByIds([])).toEqual([]);
    });

    it('finds a username regardless of letter case, keeping the original case', async () => {
      await users.add(user('id-1', 'Liav'));

      const found = await users.findByUsername(Username.from('LIAV'));

      expect(found?.username.value).toBe('Liav');
    });

    it('finds nothing for an unknown id or username', async () => {
      await users.add(user('id-1', 'liav'));

      expect(await users.findById('id-2')).toBeUndefined();
      expect(await users.findByUsername(Username.from('dana'))).toBeUndefined();
    });

    it('refuses a second user with the same username, in any letter case', async () => {
      await users.add(user('id-1', 'liav'));

      await expect(users.add(user('id-2', 'Liav'))).rejects.toThrow(UsernameTakenError);
      expect(await users.findById('id-2')).toBeUndefined();
    });

    it('keeps users apart', async () => {
      await users.add(user('id-1', 'liav'));
      await users.add(user('id-2', 'dana'));

      expect((await users.findById('id-1'))?.username.value).toBe('liav');
      expect((await users.findById('id-2'))?.username.value).toBe('dana');
    });
  });
}
