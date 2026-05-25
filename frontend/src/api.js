// src/api.js
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const TIMEOUT_MS = 10000; // 10 segundos
 
const fetchWithTimeout = (url, options = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  return fetch(url, { ...options, signal: controller.signal })
    .finally(() => clearTimeout(timer));
};
 
// errores con mensajes descriptivos
const handleResponse = async (res) => {
  if (res.ok) return res.json();
 
  let serverMessage = "";
  try {
    const errorData = await res.json();
    serverMessage = errorData.message || errorData.error || "";
  } catch {
  
  }
 
  const httpMessages = {
    400: "Datos inválidos en la solicitud",
    401: "No autorizado — inicia sesión nuevamente",
    403: "No tienes permiso para realizar esta acción",
    404: "El recurso solicitado no existe",
    409: "Conflicto — el registro ya existe",
    500: "Error interno del servidor",
    503: "Servicio no disponible, intenta más tarde",
  };
 
  throw new Error(serverMessage || httpMessages[res.status] || `Error inesperado (${res.status})`);
};
 
//  Manejo de errores de red 
const handleNetworkError = (err) => {
  if (err.name === "AbortError") throw new Error("La solicitud tardó demasiado, verifica tu conexión");
  if (!navigator.onLine) throw new Error("Sin conexión a internet");
  throw new Error(err.message || "No se pudo conectar con el servidor");
};
 
// FIX 1: Obtener el token guardado tras el login
const getAuthHeaders = () => {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};
 
export const api = {
  // Peticiones de Referencias
  getRefs: async () => {
    return fetchWithTimeout(`${API_URL}/referencias`, {
      headers: getAuthHeaders(),
    })
      .then(handleResponse)
      .catch(handleNetworkError);
  },
 
  createRef: async (refData) => {
    return fetchWithTimeout(`${API_URL}/referencias`, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(refData),
    })
      .then(handleResponse)
      .catch(handleNetworkError);
  },
 
  updateRef: async (id, refData) => {
    return fetchWithTimeout(`${API_URL}/referencias/${id}`, {
      method: "PUT",
      headers: getAuthHeaders(),
      body: JSON.stringify(refData),
    })
      .then(handleResponse)
      .catch(handleNetworkError);
  },
 
  deleteRef: async (id) => {
    return fetchWithTimeout(`${API_URL}/referencias/${id}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    })
      .then(handleResponse)
      .catch(handleNetworkError);
  },

  // PETICIÓN PARA TRAER LOS TOTALES REALES DE LAS TABLAS DE LA BD
  getGlobalStats: async () => {
    return fetchWithTimeout(`${API_URL}/stats-globales`, {
      headers: getAuthHeaders(),
    })
      .then(handleResponse)
      .catch(handleNetworkError);
  },
 
  // Petición de Autenticación conectada a BD
  login: async (correo, password, tipo) => {
    const userData = await fetchWithTimeout(`${API_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correo, password, tipo }),
    })
      .then(handleResponse)
      .catch(handleNetworkError);
 
    // FIX 1: Guardar token si el servidor lo devuelve
    if (userData.token) {
      localStorage.setItem("token", userData.token);
    }
 
    return userData;
  },
 
  logout: () => {
    localStorage.removeItem("token");
  },
};