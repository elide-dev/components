/** Allow a TSP session only after negotiation. Clear capabilities on EOF
 * and require a new hello before sending any more surface commands. */
export function supportsTable(reply: unknown): boolean {
  if (!reply || typeof reply !== "object" || !("r" in reply) || reply.r !== "hello"
    || !("v" in reply) || reply.v !== 1 || !("kinds" in reply)) return false;
  const kinds = reply.kinds;
  return Array.isArray(kinds) && ["col", "text", "table", "meter"].every(kind => kinds.includes(kind));
}
