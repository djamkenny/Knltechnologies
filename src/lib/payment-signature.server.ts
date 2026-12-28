import { createHmac, timingSafeEqual } from "node:crypto";

export function validStripeSignature(raw: string, header: string, secret: string, nowSeconds = Date.now() / 1000) {
  const parts = header.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2) ?? "";
  if (!/^\d+$/.test(timestamp) || Math.abs(nowSeconds - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex");
  return parts.filter((part) => part.startsWith("v1=")).some((part) => {
    const signature = part.slice(3);
    return /^[a-f0-9]{64}$/.test(signature) && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  });
}