export function apiClient(baseUrl) {
  const cookies = new Map();

  function cookieHeader() {
    return [...cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  function storeCookies(headers) {
    const setCookies = headers.getSetCookie ? headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair, ...attributes] = raw.split(';');
      const separator = pair.indexOf('=');
      if (separator === -1) continue;
      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1).trim();
      const expired = attributes.some((attribute) => {
        const [key, rawValue] = attribute.split('=').map((part) => part.trim().toLowerCase());
        return key === 'max-age' && Number(rawValue) <= 0;
      });
      if (expired || value === '') {
        cookies.delete(name);
      } else {
        cookies.set(name, value);
      }
    }
  }

  async function request(method, path, body, { headers: extraHeaders = {} } = {}) {
    const headers = { ...extraHeaders };
    const cookie = cookieHeader();
    if (cookie) headers.Cookie = cookie;

    let payload;
    if (body instanceof FormData) {
      payload = body;
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: payload,
    });
    storeCookies(response.headers);

    const text = await response.text();
    let parsed = text;
    if (response.status !== 204) {
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = text;
      }
    } else {
      parsed = null;
    }

    return { status: response.status, body: parsed, headers: response.headers };
  }

  return {
    get: (path, options) => request('GET', path, undefined, options),
    post: (path, body, options) => request('POST', path, body, options),
    patch: (path, body, options) => request('PATCH', path, body, options),
    delete: (path, options) => request('DELETE', path, undefined, options),
    getCookie: (name) => cookies.get(name),
    setCookie: (name, value) => cookies.set(name, value),
  };
}

export async function startTestServer({ uploadDir } = {}) {
  const { createApp } = await import('../../src/app.js');
  const app = createApp(uploadDir ? { uploadDir } : undefined);
  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    instance.on('error', reject);
  });
  const { port } = server.address();
  const resolvedUploadDir = app.locals.uploadDir;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    uploadDir: resolvedUploadDir,
    close: () => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}
