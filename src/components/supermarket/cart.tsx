import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ArrowRight, Gift, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { submitSupermarketOrder } from "@/lib/supermarket.functions";
import { money } from "@/lib/market-embed";
import { downloadOrderReceipt, type ReceiptData } from "@/lib/order-receipt";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  currency: string;
  image_url: string | null;
  stock: number;
  gift_name?: string | null;
  qty: number;
}

interface CartContextValue {
  items: CartItem[];
  count: number;
  total: number;
  currency: string;
  open: boolean;
  setOpen: (open: boolean) => void;
  qtyOf: (id: string) => number;
  add: (item: Omit<CartItem, "qty">, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "knl-shop-cart";

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed.filter((item) => item && item.id && item.qty > 0));
      }
    } catch {
      /* ignore unreadable cart */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage full or blocked */
    }
  }, [items, ready]);

  const add = useCallback((item: Omit<CartItem, "qty">, qty = 1) => {
    setItems((current) => {
      const existing = current.find((line) => line.id === item.id);
      const cap = Math.max(item.stock || 1, 1);
      if (existing) {
        return current.map((line) =>
          line.id === item.id ? { ...line, ...item, qty: Math.min(line.qty + qty, cap) } : line,
        );
      }
      return [...current, { ...item, qty: Math.min(qty, cap) }];
    });
  }, []);

  const setQty = useCallback((id: string, qty: number) => {
    setItems((current) =>
      qty <= 0
        ? current.filter((line) => line.id !== id)
        : current.map((line) => (line.id === id ? { ...line, qty: Math.min(qty, Math.max(line.stock || 1, 1)) } : line)),
    );
  }, []);

  const remove = useCallback((id: string) => setItems((current) => current.filter((line) => line.id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  const count = items.reduce((sum, line) => sum + line.qty, 0);
  const total = items.reduce((sum, line) => sum + Number(line.price) * line.qty, 0);
  const currency = items[0]?.currency ?? "GHS";

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count,
      total,
      currency,
      open,
      setOpen,
      qtyOf: (id: string) => items.find((line) => line.id === id)?.qty ?? 0,
      add,
      setQty,
      remove,
      clear,
    }),
    [items, count, total, currency, open, add, setQty, remove, clear],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <CartDrawer />
    </CartContext.Provider>
  );
}

export function CartButton({ className }: { className?: string }) {
  const { count, setOpen } = useCart();
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={() => setOpen(true)}
      aria-label={`Open cart with ${count} items`}
      className={className ?? "relative size-10 rounded-full p-0 text-luxe-ink hover:bg-luxe-soft"}
    >
      <ShoppingBag className="size-5" />
      {count > 0 ? (
        <span className="absolute right-0 top-0 flex size-5 items-center justify-center rounded-full bg-luxe-accent text-[10px] font-bold text-luxe-ink">
          {count}
        </span>
      ) : null}
    </Button>
  );
}

function CartDrawer() {
  const { items, count, total, currency, open, setOpen, setQty, remove, clear } = useCart();
  const [sending, setSending] = useState(false);
  const [placed, setPlaced] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [form, setForm] = useState({ customer_name: "", email: "", phone: "", address: "", note: "" });

  const gifts = items.filter((line) => line.gift_name);

  async function checkout(event: React.FormEvent) {
    event.preventDefault();
    if (items.length === 0) return;
    setSending(true);
    try {
      const result = await submitSupermarketOrder({
        data: {
          ...form,
          items: items.map((line) => ({ product_id: line.id, qty: line.qty })),
        },
      });
      if (!result.ok) {
        toast.error(result.error ?? "Could not place your order.");
        return;
      }
      setPlaced(result.order_id ?? "");
      const r: ReceiptData = {
        id: result.order_id ?? "",
        ...form,
        currency,
        items: items.map((l) => ({ name: l.name, qty: l.qty, unit_price: l.price })),
      };
      setReceipt(r);
      downloadOrderReceipt(r);
      clear();
      toast.success("Order sent to Home & Style.");
    } catch {
      toast.error("Could not place your order. Check your details and try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      {count > 0 && !open ? (
        <Button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed inset-x-4 bottom-4 z-40 mx-auto flex h-14 max-w-[420px] justify-between rounded-md border border-luxe-accent bg-luxe-ink px-6 text-luxe-on-ink shadow-xl hover:bg-luxe-ink/90"
        >
          <span>View cart · {count} {count === 1 ? "item" : "items"}</span>
          <span>{money(total, currency)}</span>
        </Button>
      ) : null}

      {open ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <Button
            type="button"
            variant="ghost"
            aria-label="Close cart"
            className="absolute inset-0 h-full w-full rounded-none luxury-overlay"
            onClick={() => setOpen(false)}
          />
          <aside className="luxury-cart relative flex h-full w-full max-w-[500px] flex-col overflow-y-auto border-l border-luxe-line bg-luxe-surface p-5 shadow-2xl sm:p-7">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-luxe-accent">KnL Mall · Your selection</p>
                <h2 className="font-luxe-display text-3xl font-semibold text-luxe-ink">Your shopping bag</h2>
              </div>
              <Button type="button" variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close cart" className="rounded-full text-luxe-ink hover:bg-luxe-soft">
                <X className="size-5" />
              </Button>
            </div>

            {placed ? (
              <div className="mb-6 rounded-md border border-luxe-ink/20 bg-luxe-soft p-4 text-sm text-luxe-ink">
                Your order is in. Order ID <strong className="break-all select-all">{placed}</strong>. Save it and track your order, no account needed, at <a href="/track" className="underline">knlmall.knltechnologies.com/track</a>. Questions? Call 0599607881 or WhatsApp 0507134930.
                {receipt ? (
                  <Button type="button" onClick={() => downloadOrderReceipt(receipt)} className="mt-3 w-full">
                    Download order receipt
                  </Button>
                ) : null}
              </div>
            ) : null}

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <ShoppingBag className="mb-4 size-8 text-luxe-muted" />
                <p className="font-medium">Your cart is empty.</p>
                <Button type="button" variant="link" onClick={() => setOpen(false)} className="mt-2 text-luxe-ink">
                  Continue shopping
                </Button>
              </div>
            ) : (
              <>
                <ul className="mb-6 space-y-4">
                  {items.map((line) => (
                    <li key={line.id} className="flex items-center gap-3 border-b border-luxe-line pb-4">
                      <div className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-md border border-luxe-line bg-luxe-soft text-luxe-muted">
                        <ShoppingBag className="size-6" aria-hidden />
                        {line.image_url ? <img src={line.image_url} alt={line.name} className="absolute inset-0 size-full object-contain" onError={(event) => { event.currentTarget.hidden = true; }} /> : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-luxe-display text-lg leading-6">{line.name}</p>
                        <p className="mt-1 text-xs text-luxe-muted">
                          {money(Number(line.price), line.currency)} each · {money(Number(line.price) * line.qty, line.currency)}
                        </p>
                        {line.gift_name ? (
                          <p className="mt-1 truncate text-[11px] font-semibold text-luxe-ink">Free {line.gift_name} included</p>
                        ) : null}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center rounded-md border border-luxe-line bg-luxe-surface">
                          <Button type="button" variant="ghost" size="icon" onClick={() => setQty(line.id, line.qty - 1)} aria-label={`Remove one ${line.name}`} className="size-8 rounded-full text-luxe-ink hover:bg-luxe-soft"><Minus className="size-3 text-luxe-ink" /></Button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums">{line.qty}</span>
                          <Button type="button" variant="ghost" size="icon" onClick={() => setQty(line.id, line.qty + 1)} aria-label={`Add one ${line.name}`} className="size-8 rounded-full text-luxe-ink hover:bg-luxe-soft"><Plus className="size-3 text-luxe-ink" /></Button>
                        </div>
                        <Button type="button" variant="ghost" size="sm" onClick={() => remove(line.id)} aria-label={`Remove ${line.name}`} className="h-6 px-1 text-[11px] text-luxe-muted hover:text-luxe-ink">
                          <Trash2 className="size-3" /> Remove
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mb-6 flex items-center justify-between border-y border-luxe-line py-4">
                  <span className="font-medium">Order total · {count} {count === 1 ? "item" : "items"}</span>
                  <span className="font-luxe-display text-2xl font-semibold text-luxe-ink">{money(total, currency)}</span>
                </div>

                {gifts.length > 0 ? (
                  <div className="mb-6 rounded-md border border-luxe-line bg-luxe-soft p-3 text-luxe-ink">
                    <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.14em]"><Gift className="size-4" /> Free with this order</p>
                    {gifts.map((line) => (
                      <p key={line.id} className="mt-2 text-xs font-semibold">{line.qty} × {line.gift_name} with {line.name}</p>
                    ))}
                  </div>
                ) : null}

                <form onSubmit={checkout} className="space-y-4">
                  <h3 className="font-luxe-display text-2xl">Delivery details</h3>
                  {([
                    { key: "customer_name", label: "Your name", required: true },
                    { key: "email", label: "Email", required: true, type: "email" },
                    { key: "phone", label: "Phone", required: false },
                    { key: "address", label: "Delivery address", required: false },
                  ] as const).map((field) => (
                    <label key={field.key} className="block">
                      <span className="mb-1.5 block text-xs font-medium text-luxe-ink">
                        {field.label}{field.required ? " *" : ""}
                      </span>
                      <input
                        required={field.required}
                        type={"type" in field ? field.type : "text"}
                        value={form[field.key]}
                        onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                        className="luxury-field w-full"
                      />
                    </label>
                  ))}
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-luxe-ink">Note for the shopper</span>
                    <textarea rows={3} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} className="luxury-field w-full" />
                  </label>
                  <Button variant="luxury" type="submit" disabled={sending} className="h-12 w-full">
                    {sending ? "Sending order…" : `Checkout · ${money(total, currency)}`} <ArrowRight />
                  </Button>
                  <p className="text-center text-xs leading-5 text-luxe-muted">We’ll contact you to confirm availability and delivery details.</p>
                </form>
              </>
            )}
          </aside>
        </div>
      ) : null}
    </>
  );
}
