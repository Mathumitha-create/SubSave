import axios from "axios";
import toast from "react-hot-toast";
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  headers: {
    "X-Requested-With": "XMLHttpRequest",
  },
});
let refreshing = null;
const err = (e) =>
  toast.error(
    e.response?.data?.message ||
      "Cannot reach SubSave. Check that the API and database are running.",
  );
api.interceptors.response.use(
  (r) => r,
  async (e) => {
    const config = e.config;
    if (
      e.response?.status === 401 &&
      config &&
      !config._retried &&
      !config.url?.startsWith("/auth/")
    ) {
      config._retried = true;
      try {
        if (!refreshing)
          refreshing = api.post("/auth/refresh").finally(() => {
            refreshing = null;
          });
        await refreshing;
        return api(config);
      } catch {
        window.dispatchEvent(new Event("session-expired"));
      }
    }
    return Promise.reject(e);
  },
);
export { api, err };
