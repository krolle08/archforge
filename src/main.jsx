import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ArchForge from "archforge.jsx";

// ── window.storage polyfill (localStorage-backed) ──────────────────────────
window.storage = {
  set: async (key, value) => {
    localStorage.setItem(key, value);
  },
  get: async (key) => {
    const value = localStorage.getItem(key);
    return value !== null ? { value } : null;
  },
  list: async (prefix) => {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(prefix));
    return { keys };
  },
  del: async (key) => {
    localStorage.removeItem(key);
  },
};

// ── Redirect Anthropic API calls through local Vite proxy ──────────────────
const _origFetch = window.fetch.bind(window);
window.fetch = (url, opts) => {
  if (typeof url === "string" && url.startsWith("https://api.anthropic.com")) {
    url = url.replace("https://api.anthropic.com", "/anthropic");
  }
  return _origFetch(url, opts);
};

// ── Mount ──────────────────────────────────────────────────────────────────
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ArchForge />
  </StrictMode>
);
