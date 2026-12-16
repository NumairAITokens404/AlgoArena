export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function positiveId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, 'Invalid ID.');
  return id;
}
