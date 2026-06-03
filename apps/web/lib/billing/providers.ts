import Stripe from "stripe";
import Razorpay from "razorpay";
import { getRazorpayConfig, getStripeConfig } from "./env";

let stripeClient: Stripe | undefined;
let razorpayClient: Razorpay | undefined;

export function getStripeClient() {
  if (!stripeClient) {
    stripeClient = new Stripe(getStripeConfig().secretKey);
  }

  return stripeClient;
}

export function getRazorpayClient() {
  if (!razorpayClient) {
    const config = getRazorpayConfig();

    razorpayClient = new Razorpay({
      key_id: config.keyId,
      key_secret: config.keySecret,
    });
  }

  return razorpayClient;
}
