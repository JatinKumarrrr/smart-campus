import { describe, expect, it } from 'vitest';
import { changedFields } from '../hooks/useEntityForm.js';
import { apiError } from '../test/renderApp.jsx';
import { cleanParams, CONFLICT_TEXT, formErrors } from './masterData.js';

describe('formErrors', () => {
  it('puts each 400 detail on its field, with the server message', () => {
    const error = apiError(400, {
      code: 'VALIDATION_ERROR',
      details: [
        { field: 'code', message: 'Use 1–10 letters or digits.' },
        { field: 'name', message: 'Too small.' },
      ],
    });
    expect(formErrors(error, { fields: ['code', 'name'] })).toEqual({
      fields: { code: 'Use 1–10 letters or digits.', name: 'Too small.' },
      message: null,
    });
  });

  it('says "Already exists." on the field of a 409', () => {
    const error = apiError(409, {
      code: 'CONFLICT',
      message: 'A record with this email already exists.',
      details: [{ field: 'email', message: 'Already in use.' }],
    });
    expect(formErrors(error, { fields: ['email'] })).toEqual({
      fields: { email: CONFLICT_TEXT },
      message: null,
    });
  });

  it("moves a room's (blockId, number) 409 onto Number", () => {
    const error = apiError(409, {
      details: [
        { field: 'blockId', message: 'Already in use.' },
        { field: 'number', message: 'Already in use.' },
      ],
    });
    const result = formErrors(error, {
      fields: ['blockId', 'number'],
      conflictAliases: { blockId: 'number' },
    });
    expect(result).toEqual({ fields: { number: CONFLICT_TEXT }, message: null });
  });

  it('uses the server message at the top when a detail has no field on the form', () => {
    const error = apiError(400, {
      message: 'The request is not valid.',
      details: [{ field: '', message: 'Send at least one field to change.' }],
    });
    expect(formErrors(error, { fields: ['name'] })).toEqual({
      fields: {},
      message: 'The request is not valid.',
    });
  });

  it('shows the self-lockout 409 (no details) as a top message', () => {
    const error = apiError(409, { message: 'You cannot change your own role.' });
    expect(formErrors(error, { fields: ['role'] })).toEqual({
      fields: {},
      message: 'You cannot change your own role.',
    });
  });

  it('gives a friendly message when the server cannot be reached', () => {
    expect(formErrors(new Error('Network Error'), { fields: ['name'] }).message).toMatch(
      "Can't reach the server",
    );
  });
});

describe('changedFields', () => {
  it('keeps only the values that changed', () => {
    expect(
      changedFields({ name: 'A', floor: 2, cost: null }, { name: 'B', floor: 2, cost: null }),
    ).toEqual({ name: 'B' });
  });
});

describe('cleanParams', () => {
  it('drops empty filters', () => {
    expect(cleanParams({ q: '', status: 'RETIRED', blockId: undefined, page: 1 })).toEqual({
      status: 'RETIRED',
      page: 1,
    });
  });
});
