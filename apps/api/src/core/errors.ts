/** `code` is translated by the client; `message` is for developers. */
export class AppError extends Error {
  constructor(readonly code: string, readonly status = 400, readonly details?: unknown) { super(code); }
}
export const notFound = (what = 'NOT_FOUND') => new AppError(what, 404);
