/**
 * Utility to extract clean, user-friendly error messages from any error object
 * (Axios HTTP responses, network failures, validation errors, timeouts, etc.)
 */
export function getErrorMessage(err: any, fallback = 'An unexpected error occurred. Please try again.'): string {
  if (!err) return fallback;

  if (typeof err === 'string') return err;

  // Handle Axios response data
  const data = err.response?.data;
  if (data) {
    // If backend provided field-level validation errors
    if (data.errors) {
      if (Array.isArray(data.errors) && data.errors.length > 0) {
        const messages = data.errors
          .map((e: any) => {
            if (typeof e === 'string') return e;
            if (e.message && e.field) return `${e.field}: ${e.message}`;
            if (e.message && e.path) {
              const p = Array.isArray(e.path) ? e.path.join('.') : e.path;
              return `${p}: ${e.message}`;
            }
            return e.message || '';
          })
          .filter(Boolean);
        if (messages.length > 0) {
          return messages.join('\n• ');
        }
      } else if (typeof data.errors === 'object') {
        const messages = Object.entries(data.errors)
          .map(([key, val]: [string, any]) => {
            if (typeof val === 'string') return `${key}: ${val}`;
            if (val && typeof val === 'object' && val.message) return `${key}: ${val.message}`;
            return '';
          })
          .filter(Boolean);
        if (messages.length > 0) {
          return messages.join('\n• ');
        }
      }
    }

    if (Array.isArray(data.message) && data.message.length > 0) {
      return data.message
        .map((m: any) => (typeof m === 'string' ? m : m.message || JSON.stringify(m)))
        .join('\n• ');
    }

    if (data.message && typeof data.message === 'string') {
      // Check if message is a JSON string of Zod errors
      if (data.message.startsWith('[') && data.message.endsWith(']')) {
        try {
          const parsed = JSON.parse(data.message);
          if (Array.isArray(parsed)) {
            const list = parsed
              .map((p) => {
                const path = Array.isArray(p.path) ? p.path.join('.') : '';
                return path ? `${path}: ${p.message}` : p.message;
              })
              .filter(Boolean);
            if (list.length > 0) return list.join('\n• ');
          }
        } catch {
          // ignore parsing error
        }
      }
      return data.message;
    }

    if (data.error && typeof data.error === 'string') {
      return data.error;
    }
  }

  // Handle Network / connection / timeout errors
  const rawMsg = String(err.message || '').toLowerCase();
  if (
    err.message === 'Network Error' ||
    err.code === 'ECONNABORTED' ||
    err.code === 'ECONNREFUSED' ||
    rawMsg.includes('network error') ||
    rawMsg.includes('timeout') ||
    rawMsg.includes('failed to connect')
  ) {
    return 'Unable to connect to server. Please check your internet connection or verify the backend server is running.';
  }

  // Handle HTTP status codes without explicit messages
  if (err.response?.status === 401) {
    return 'Session expired. Please log in again.';
  }
  if (err.response?.status === 403) {
    return 'Access denied. You do not have permission for this action.';
  }
  if (err.response?.status === 404) {
    return 'Requested record or endpoint was not found.';
  }
  if (err.response?.status && err.response.status >= 500) {
    return 'Internal server error. Please try again in a few moments.';
  }

  if (err.message && typeof err.message === 'string') {
    return err.message;
  }

  return fallback;
}
