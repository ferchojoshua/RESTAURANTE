import axios from "axios";
import { API } from "../config/config";
import Cookie from "js-cookie";
import { getUserDetailsInLocalStorage } from "./UserDetails";
import { getLanguage } from "./LocalizationHelper";

// Helper function to extract access token from cookies
const getAccessTokenFromCookies = () => {
  const cookies = document.cookie.split(';');
  for (let cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === 'accessToken') {
      return value;
    }
  }
  return null;
};

const apiClient = axios.create({
  baseURL: API,
});

apiClient.interceptors.request.use(
  (config) => {
    // Add 'lang' as a query parameter from localStorage
    const lang = getLanguage();  // Get 'lang' from localStorage

    if (lang) {
      const separator = config.url.includes('?') ? '&' : '?'; // Check if the URL already has query params
      config.url = `${config.url}${separator}lang=${lang}`;  // Append the 'lang' query param
    }

    // Add Authorization header with Bearer token from cookies
    const accessToken = getAccessTokenFromCookies();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    config.withCredentials = true;
    return config;
  },
  (error) => Promise.reject(error)
);

let retryCounter = 0;
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Si no hay respuesta del servidor, probablemente es un error de red
    if (!error.response) {
      console.error('Error de red:', error.message);
      return Promise.reject(error);
    }
    
    const originalRequest = error.config;

    const user = getUserDetailsInLocalStorage();
    const role = user?.role || "";

    if(error.response.status === 402) { // payment required, subscription is not active
      window.location.href = "/dashboard/inactive-subscription"
      return Promise.reject(error);
    }

    if ((error.response.status === 401 || error.response.status === 403) && !originalRequest._retry) {
      if (isRefreshing) {
        // Si ya estamos refrescando el token, añadir esta solicitud a la cola
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            return apiClient(originalRequest);
          })
          .catch(err => {
            return Promise.reject(err);
          });
      }
      
      originalRequest._retry = true;
      isRefreshing = true;

      retryCounter+=1;

      if(retryCounter > 3) {
        Cookie.remove("restroprosaas__authenticated");
        if(role == "superadmin") {
          window.location.href = "/superadmin";
        } else {
          window.location.href = "/login";
        }
        processQueue(new Error('Max retry reached'));
        return Promise.reject(error);
      }

      try {
        let res;
        if(role == "superadmin") {
          res = await apiClient.post("/api/v1/superadmin/refresh-token")
        } else {
          res = await apiClient.post("/api/v1/auth/refresh-token")
        }

        const data = res.data;

        if(res.status == 401 || res.status == 403) {
          if(role == "superadmin") {
            window.location.href = "/superadmin";
          } else {
            window.location.href = "/login";
          }
          processQueue(new Error('Authentication failed'));
          return Promise.reject(error);
        }
        retryCounter = 0;
        isRefreshing = false;
        processQueue(null);
        return apiClient(originalRequest);
      } catch (error) {
        // Handle refresh token error (e.g., redirect to login)
        console.error(error);
        if(role == "superadmin") {
          window.location.href = "/superadmin";
        } else {
          window.location.href = "/login";
        }
        isRefreshing = false;
        processQueue(error);
        return Promise.reject(error);
      }
    } else {
      return Promise.reject(error);
    }
  }
);

export default apiClient;