import axios from "axios";

// ✅ Change to port 5001
const API = axios.create({
  baseURL: "http://localhost:5001/api", // Changed from 5000 to 5001
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor - automatically add token to all requests
API.interceptors.request.use(
  (config) => {
    try {
      const userData = localStorage.getItem("user");

      if (userData) {
        const parsedData = JSON.parse(userData);
        const token = parsedData?.token;

        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      }
    } catch (error) {
      console.error("Error adding token to request:", error);
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Response interceptor - handle token expiration
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

export default API;
