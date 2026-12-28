import { createFileRoute, Outlet } from "@tanstack/react-router";
import { CartProvider } from "@/components/supermarket/cart";

export const Route = createFileRoute("/supermarket")({
  component: SupermarketLayout,
});

function SupermarketLayout() {
  return (
    <CartProvider>
      <Outlet />
    </CartProvider>
  );
}
