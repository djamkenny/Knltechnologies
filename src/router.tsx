import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

const isNetworkError = (e: unknown) =>
  e instanceof TypeError && /failed to fetch|load failed|networkerror/i.test(e.message);

// A dropped connection (e.g. preview reload, flaky mobile data) must never blank the app:
// retry network failures quietly and swallow the stray unhandled rejection.
if (typeof window !== "undefined" && !(window as any).__knlNetGuard) {
  (window as any).__knlNetGuard = true;
  window.addEventListener("unhandledrejection", (ev) => {
    if (isNetworkError(ev.reason)) ev.preventDefault();
  });
}

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: (count, err) => (isNetworkError(err) ? count < 4 : count < 1),
        retryDelay: (n) => Math.min(1000 * 2 ** n, 8000),
      },
      mutations: { retry: (count, err) => isNetworkError(err) && count < 2 },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
