import bcrypt from 'bcryptjs';

// SDLC §16: bcrypt cost 10.
export const BCRYPT_COST = 10;

// Methods live on one object so tests can spy on them.
export const passwords = {
  hash: (plain) => bcrypt.hash(plain, BCRYPT_COST),
  verify: (plain, hash) => bcrypt.compare(plain, hash),
};
