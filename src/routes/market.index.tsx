import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/market/")({
  loader: () => {
    throw redirect({ to: "/" });
  },
});
