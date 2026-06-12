import axios, { AxiosInstance, AxiosResponse } from "axios";
import { queryClient } from "utils/queryClient";
import { storedTokens } from "utils/storedTokens";
import { T_Api_Success_Res } from "./api.types";

export const API_URL = import.meta.env.VITE_APP_API_URL;

const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 3 * 60 * 1000,
});

function refresh() {
  return new Promise((resolve, reject) => {
    api
      .post("/user/refresh-token", { refreshToken: storedTokens.refreshToken.getToken() })
      .then((res) => {
        const data = res.data as T_Api_Success_Res<{ accessToken: string }>;
        storedTokens.accessToken.setToken(data.result.accessToken);
        return resolve(data.result.accessToken);
      })
      .catch(async (error) => {
        storedTokens.accessToken.removeToken();
        storedTokens.refreshToken.removeToken();
        window.location.replace("/");
        queryClient.clear();
        return reject(error.response?.data?.message);
        // try {
        //   return await api.get("/auth/logout", authHeader());
        // } catch (err) {
        //   return reject(error);
        // }
      });
  });
}
// api.interceptors.request.use(
//   (config) => {
//     const token = storedTokens.accessToken.getToken();
//     if (token) {
//       config.headers.Authorization = `Bearer ${token}`;
//     }
//     return config;
//   },
//   (error) => {
//     return Promise.reject(error);
//   },
// );
// api.interceptors.response.use(
//   (res: AxiosResponse) => {
//     return res;
//   },
//   async (err) => {
//     const originalRequest = err.config;
//     // Todo: instance check axios error or plain Error / Network error
//     if (err.response?.status === 401 && err.response.data.message === "Unauthorized" && !originalRequest._retry) {
//       originalRequest._retry = true;
//       const token = await refresh();
//       err.config.headers.Authorization = `Bearer ${token}`;

//       return await api(originalRequest);
//     } else {
//       return Promise.reject(err);
//     }
//   },
// );

// Attach JWT from localStorage on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global 401 handling — token expired or invalid
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export { api };
