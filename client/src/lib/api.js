export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

const PUBLIC_AUTH_PATHS = new Set(['/auth/login', '/auth/me']);

export async function api(path, { method = 'GET', body, form, skipAuthRedirect = false, headers = {} } = {}) {
  const requestHeaders = { Accept: 'application/json', ...headers };
  const options = { method, credentials: 'same-origin', headers: requestHeaders };

  if (form !== undefined) {
    options.body = form;
  } else if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi Anda.', {
      code: 'NETWORK_ERROR',
    });
  }

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const error = data?.error;
    const apiError = new ApiError(
      error?.message || `Permintaan gagal (status ${response.status})`,
      {
        status: response.status,
        code: error?.code || 'REQUEST_FAILED',
        details: error?.details,
      },
    );

    if (
      response.status === 401 &&
      !skipAuthRedirect &&
      !PUBLIC_AUTH_PATHS.has(path)
    ) {
      unauthorizedHandler?.();
    }
    throw apiError;
  }

  return data;
}
