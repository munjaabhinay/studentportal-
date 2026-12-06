/**
 * Thin fetch wrapper for the same-origin /api. Always sends the session cookie
 * and turns error responses into { code, status, message } objects.
 */
export class ApiError extends Error {
  constructor({ code, status, message }) {
    super(message)
    this.code = code
    this.status = status
  }
}

export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  const headers = new Headers({ Accept: 'application/json' })
  if (body !== undefined) headers.set('Content-Type', 'application/json')

  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ApiError({ code: 'aborted', status: null, message: 'Request cancelled.' })
    }
    throw new ApiError({
      code: 'network_error',
      status: null,
      message: 'Cannot reach the server. Check your connection and try again.',
    })
  }

  if (response.status === 204) return null

  let payload = null
  try {
    payload = await response.json()
  } catch {
    // Non-JSON usually means the API function crashed or is not deployed.
    if (!response.ok) {
      throw new ApiError({
        code: 'invalid_server_response',
        status: response.status,
        message: `The server returned an unexpected response (HTTP ${response.status}). Open /api/health to diagnose.`,
      })
    }
  }

  if (!response.ok) {
    throw new ApiError({
      code: payload?.error?.code || 'request_failed',
      status: response.status,
      message: payload?.error?.message || 'The request could not be completed.',
    })
  }
  return payload
}

export const api = {
  get: (path, options) => apiRequest(path, options),
  post: (path, body) => apiRequest(path, { method: 'POST', body }),
  patch: (path, body) => apiRequest(path, { method: 'PATCH', body }),
  delete: (path) => apiRequest(path, { method: 'DELETE' }),
}
