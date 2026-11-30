import { z } from 'zod';

export function formatErrorMessage(error: any, fallback = 'Operation failed'): string {
  if (!error) return fallback;

  if (error instanceof z.ZodError) {
    const issues = error.errors.map((e) => {
      const field = e.path.filter((p) => typeof p === 'string').join('.');
      return field ? `${field}: ${e.message}` : e.message;
    });
    return issues.join('\n• ');
  }

  if (error.code === 11000) {
    const key = Object.keys(error.keyPattern || {})[0] || 'record';
    return `A ${key} with this value already exists in the system.`;
  }

  if (error.name === 'ValidationError') {
    const msgs = Object.values(error.errors || {}).map((e: any) => e.message);
    return msgs.join('\n• ') || error.message;
  }

  if (error.message && typeof error.message === 'string') {
    // If error.message is stringified JSON from Zod
    if (error.message.startsWith('[') && error.message.endsWith(']')) {
      try {
        const parsed = JSON.parse(error.message);
        if (Array.isArray(parsed) && parsed[0]?.message) {
          return parsed.map((p) => p.message).join('\n• ');
        }
      } catch {
        // ignore
      }
    }
    return error.message;
  }

  return fallback;
}
