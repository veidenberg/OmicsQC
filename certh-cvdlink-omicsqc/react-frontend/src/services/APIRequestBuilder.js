// import keycloak from '../auth/keycloackConfig';
// const DEV_BYPASS_AUTH = import.meta.env.VITE_DEV_BYPASS_AUTH;

export default function createRequest(baseURL) {
  return async function request(path, method = 'GET', body = null, headers = { 'Content-Type': 'application/json' }) {
    try {
      const isFormData = body instanceof FormData;

      const { 'Content-Type': _ct, ...headersWithoutContentType } = headers;
      const finalHeaders = isFormData ? headersWithoutContentType : headers;

      const config = {
        method,
        headers: finalHeaders,
        credentials: 'include', // if the old auth uses cookies/sessions — remove if it uses its own token header
      };

      if (body && ['POST', 'PUT', 'PATCH'].includes(method)) {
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