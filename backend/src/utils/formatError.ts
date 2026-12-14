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
    let label = key;
    if (key.includes('connectionNumber')) label = 'Gas Connection Number';
    else if (key.includes('mobileNumber') || key === 'mobile') label = 'Mobile Number';
    else if (key.includes('customerId')) label = 'Customer ID';
    else if (key.includes('consumerNumber')) label = 'Consumer Number';
    return `A record with this ${label} already exists in the system.`;
  }

  if (error.name === 'CastError') {
    return `Invalid format provided for ${error.path || 'field'}.`;
  }

  if (error.name === 'ValidationError') {
    const msgs = Object.values(error.errors || {}).map((e: any) => e.message);
    return msgs.join('\n• ') || error.message;
  }

  if (error.message && typeof error.message === 'string') {
    if (
      error.message.includes('buffering timed out') ||
      error.message.includes('Server selection timed out') ||
      error.message.includes('Topology is closed')
    ) {
      return 'Database connection is unavailable. Please make sure MongoDB is running and try again.';
    }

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
