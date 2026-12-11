/** Session JWT sent as `Authorization: Bearer`, for hosts that drop iframe cookies. */
export function bearerToken(header: string | null): string | null {
  if (!header) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match?.[1] ?? null;
}
