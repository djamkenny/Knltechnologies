import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CreditCard, Landmark, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPaymentOptions } from "@/lib/account-payments.functions";
import type { PaymentMethod } from "@/lib/payment-rules";

export function PaymentOptions({ value, onChange, disabled, manual = true }: { value: PaymentMethod; onChange: (value: PaymentMethod) => void; disabled?: boolean; manual?: boolean }) {
  const get = useServerFn(getPaymentOptions);
  const { data, isPending } = useQuery({ queryKey: ["payment-options"], queryFn: () => get(), staleTime: 30_000 });
  return <div className="flex flex-wrap gap-2" role="group" aria-label="Payment method">
    <Button type="button" size="sm" variant={value === "paystack" ? "default" : "outline"} aria-pressed={value === "paystack"} disabled={disabled || !data?.paystack} onClick={() => onChange("paystack")}><Smartphone className="size-3.5" /> Paystack</Button>
    <Button type="button" size="sm" variant={value === "stripe" ? "default" : "outline"} aria-pressed={value === "stripe"} disabled={disabled || !data?.stripe} onClick={() => onChange("stripe")}><CreditCard className="size-3.5" /> Stripe</Button>
    {manual && <Button type="button" size="sm" variant={value === "manual" ? "default" : "outline"} aria-pressed={value === "manual"} disabled={disabled} onClick={() => onChange("manual")}><Landmark className="size-3.5" /> I paid by transfer</Button>}
    {!isPending && (!data?.paystack || !data?.stripe) && <p className="w-full text-[11px] text-muted-foreground">{!data?.paystack && !data?.stripe ? "Online payments aren't connected yet." : `${!data?.stripe ? "Stripe" : "Paystack"} isn't connected yet.`}</p>}
  </div>;
}