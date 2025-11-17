/**
 * Cleans a username by removing trailing numbers
 * If the username is just a UUID or user ID, returns null
 */
export function cleanUsername(username: string | undefined | null): string | null {
  if (!username) return null;
  
  // Check if it's a UUID (contains hyphens and is 36 chars) or looks like a user ID
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidPattern.test(username)) {
    return null; // Don't display UUIDs
  }
  
  // Remove trailing numbers
  const cleaned = username.replace(/\d+$/, '').trim();
  
  // If after cleaning it's empty or just whitespace, return null
  if (!cleaned || cleaned.length === 0) {
    return null;
  }
  
  return cleaned;
}

/**
 * Formats username for display with @ prefix
 */
export function formatUsername(username: string | undefined | null): string {
  const cleaned = cleanUsername(username);
  if (!cleaned) return '';
  return `@${cleaned}`;
}

