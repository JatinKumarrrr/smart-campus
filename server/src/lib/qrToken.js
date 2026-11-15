import { customAlphabet } from 'nanoid';

// SDLC §13: rooms and assets get a unique qrToken of 10 random characters.
// The alphabet leaves out look-alike characters (0, 1, i, l, o), so a printed token is easy to read.
export const QR_TOKEN_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
export const QR_TOKEN_LENGTH = 10;
export const QR_TOKEN_PATTERN = /^[2-9a-hjkmnp-z]{10}$/;

// Fully random (crypto) tokens for rooms and assets created through the API.
// Seeded rows use fixed-seed tokens instead; see prisma/seed.js and decision 0005.
export const newQrToken = customAlphabet(QR_TOKEN_ALPHABET, QR_TOKEN_LENGTH);
