import { beforeEach, describe, expect, it } from 'vitest';
import { UserService } from '../../../src/application/services/UserService.js';
import { ValidationError } from '../../../src/domain/errors/errors.js';
import { Username } from '../../../src/domain/users/Username.js';
import { UsernameTakenError } from '../../../src/domain/users/UsernameTakenError.js';
import { InMemoryUserRepository } from '../../../src/infrastructure/memory/InMemoryUserRepository.js';
import { ScryptPasswordHasher } from '../../../src/infrastructure/security/ScryptPasswordHasher.js';
import { UuidGenerator } from '../../../src/infrastructure/system/UuidGenerator.js';

describe('UserService', () => {
  let users: InMemoryUserRepository;
  let hasher: ScryptPasswordHasher;
  let service: UserService;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    hasher = new ScryptPasswordHasher();
    service = new UserService({ users, hasher, ids: new UuidGenerator() });
  });

  it('registers a new user', async () => {
    const user = await service.register('liav', 'secret-password');

    expect(user.username.value).toBe('liav');
    expect(await users.findById(user.id)).toEqual(user);
  });

  it('stores a hash of the password, never the password itself', async () => {
    const user = await service.register('liav', 'secret-password');

    const stored = await users.findByUsername(Username.from('liav'));
    expect(stored?.passwordHash).not.toContain('secret-password');
    expect(await hasher.verify('secret-password', user.passwordHash)).toBe(true);
  });

  it('refuses a username that is already taken, in any letter case', async () => {
    await service.register('liav', 'secret-password');

    await expect(service.register('LIAV', 'other-password')).rejects.toThrow(UsernameTakenError);
  });

  it('lets only one of two simultaneous registrations take a username', async () => {
    const results = await Promise.allSettled([
      service.register('liav', 'secret-password'),
      service.register('Liav', 'secret-password'),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((result) => result.status === 'rejected')?.reason).toBeInstanceOf(
      UsernameTakenError,
    );
  });

  it('refuses an invalid username', async () => {
    await expect(service.register('no spaces', 'secret-password')).rejects.toThrow(ValidationError);
  });

  it('refuses a password that is too short', async () => {
    await expect(service.register('liav', 'short')).rejects.toThrow(ValidationError);
    expect(await users.findByUsername(Username.from('liav'))).toBeUndefined();
  });

  it('gives every user a different id', async () => {
    const liav = await service.register('liav', 'secret-password');
    const dana = await service.register('dana', 'secret-password');

    expect(liav.id).not.toBe(dana.id);
  });
});
