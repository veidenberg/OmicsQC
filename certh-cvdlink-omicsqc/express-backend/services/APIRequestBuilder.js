function createRequest(baseURL) {
  return async function request(path, options = {}) {
    const {
      method = 'GET',
      body = null,
      headers = {},
      authToken,
    } = options;

    try {
      const isFormData = body instanceof FormData;

      // Copy caller headers so we never mutate the object they passed in.
      const finalHeaders = { ...headers };

      // JSON bodies need a Content-Type; FormData must NOT set one (fetch adds
      // the multipart boundary itself). 
      if (!isFormData && body != null && !finalHeaders['Content-Type']) {
        finalHeaders['Content-Type'] = 'application/json';
      }

      // Forward the Keycloak token if one was passed in.
      if (authToken) {
        finalHeaders['Authorization'] = `Bearer ${authToken}`;
      }

      const config = { method, headers: finalHeaders };

      if (body != null && ['POST', 'PUT', 'PATCH'].includes(method)) {
        config.body = isFormData ? body : JSON.stringify(body);
      }

      const res = await fetch(baseURL + path, config);
      return await res.json();
    } catch (error) {
      console.error(`API error [${path}]:`, error);
      return { success: false, message: 'Network error', data: null, error };
    }
  };
}

module.exports = { createRequest };
