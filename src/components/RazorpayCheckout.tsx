export {
  UpiCheckout as RazorpayCheckout,
  type UpiCheckoutProps as RazorpayCheckoutProps,
  type CheckoutPurchase,
  type CheckoutSku,
} from "~/components/UpiCheckout";

export function loadRazorpayCheckout(): Promise<void> {
  return Promise.reject(new Error("Razorpay checkout has been replaced by Direct UPI QR."));
}
