import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFid, readMiniAppUser } from './miniapp-user.ts';

describe('readMiniAppUser', () => {
  it('reads a Terminus-style context', () => {
    const user = readMiniAppUser({
      user: { fid: 3, username: 'dwr', displayName: 'Dan', pfpUrl: 'https://example.com/p.png' },
    });
    assert.deepEqual(user, {
      fid: 3,
      username: 'dwr',
      displayName: 'Dan',
      pfpUrl: 'https://example.com/p.png',
    });
  });

  it('accepts a string FID and a missing Quilcast username', () => {
    const user = readMiniAppUser({
      user: { fid: '42', username: undefined, display_name: 'Ada' },
    });
    assert.equal(user?.fid, 42);
    assert.equal(user?.username, 'fid-42');
    assert.equal(user?.displayName, 'Ada');
  });

  it('replaces a fid: placeholder username', () => {
    const user = readMiniAppUser({ user: { fid: 9, username: 'fid:9' } });
    assert.equal(user?.username, 'fid-9');
  });

  it('rejects a missing user', () => {
    assert.equal(readMiniAppUser({}), null);
    assert.equal(readMiniAppUser({ user: { fid: 0 } }), null);
    assert.equal(readFid('nope'), null);
  });
});
