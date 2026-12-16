import axios from "axios";

export const adminApi = axios.create({
  baseURL: "/api/admin",
  withCredentials: true,
  timeout: 15000
});

export async function adminLogin(email, password) {
  const { data } = await adminApi.post("/auth/login", {
    email,
    password
  });
  return data.user;
}

export async function adminSession() {
  const { data } = await adminApi.get("/auth/me");
  return data.user;
}

export async function adminLogout() {
  return adminApi.post("/auth/logout");
}

export async function getDashboard() {
  const { data } = await adminApi.get("/dashboard");
  return data.stats;
}
