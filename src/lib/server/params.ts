export class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadRequestError";
  }
}

export function requireQueryParam(
  params: URLSearchParams,
  key: string
): string {
  const value = params.get(key);
  if (!value) {
    throw new BadRequestError(`Missing required query parameter: ${key}`);
  }
  return value;
}

export function requirePositiveIntParam(
  params: URLSearchParams,
  key: string
): number {
  const value = requireQueryParam(params, key);
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new BadRequestError(`${key} must be a positive integer`);
  }
  return parsed;
}

export function requireNonNegativeIntParam(
  params: URLSearchParams,
  key: string
): number {
  const value = requireQueryParam(params, key);
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new BadRequestError(`${key} must be a non-negative integer`);
  }
  return parsed;
}
