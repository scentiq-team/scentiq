import { describe, expect, it } from 'vitest';
import { createProblem } from './problem.js';

describe('createProblem', () => {
  it('names the status and gives a stable code', () => {
    const problem = createProblem({ status: 404 });
    expect(problem).toMatchObject({ type: 'about:blank', title: 'Not Found', status: 404 });
    expect(typeof problem.code).toBe('string');
  });

  it('turns a status outside 400 to 599 into a 500', () => {
    expect(createProblem({ status: 200 }).status).toBe(500);
    expect(createProblem({ status: 399 }).status).toBe(500);
    expect(createProblem({ status: 600 }).status).toBe(500);
    expect(createProblem({ status: 400 }).status).toBe(400);
    expect(createProblem({ status: 599 }).status).toBe(599);
  });

  it('falls back to the generic title for a status Node has no name for', () => {
    expect(createProblem({ status: 599 }).title).toBe('Error');
  });

  it('keeps the request id only when there is one', () => {
    expect(createProblem({ status: 400 })).not.toHaveProperty('requestId');
    expect(createProblem({ status: 400, requestId: 'req-1' }).requestId).toBe('req-1');
  });

  it('lists issues only when there are some, and never adds a message', () => {
    expect(createProblem({ status: 422, issues: [] })).not.toHaveProperty('issues');
    const problem = createProblem({
      status: 422,
      issues: [{ path: 'name', code: 'too_small' }],
    });
    expect(problem.issues).toEqual([{ path: 'name', code: 'too_small' }]);
    expect(problem).not.toHaveProperty('message');
  });

  it('uses the code it is given instead of the one for the status', () => {
    const problem = createProblem({ status: 400, code: 'validation_error' });
    expect(problem.code).toBe('validation_error');
  });
});
