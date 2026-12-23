export interface RazorpayCredentials {
  keyId: string;
  keySecret: string;
}

export interface RazorpayOrderInput {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  status: string;
  notes?: Record<string, unknown>;
}

export interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number | string;
  currency: string;
  status: string;
}

export interface RazorpayPlanInput {
  period: "daily" | "weekly" | "monthly" | "quarterly" | "yearly";
  interval: number;
  item: {
    name: string;
    amount: number;
    currency: string;
    description?: string;
  };
  notes?: Record<string, string>;
}

export interface RazorpayPlan {
  id: string;
}

export interface RazorpaySubscriptionInput {
  plan_id: string;
  total_count: number;
  quantity: number;
  customer_notify: 0 | 1;
  notes?: Record<string, string>;
}

export interface RazorpaySubscription {
  id: string;
  status?: string;
  current_start?: number | null;
  current_end?: number | null;
  notes?: Record<string, unknown>;
}

export class RazorpayApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "RazorpayApiError";
    this.status = status;
  }
}

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";
const REQUEST_TIMEOUT_MS = 15_000;
const SAFE_ID_PATTERN = /^[A-Za-z0-9_]+$/;

function encodeBasicAuth(credentials: RazorpayCredentials): string {
  const bytes = new TextEncoder().encode(`${credentials.keyId}:${credentials.keySecret}`);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return `Basic ${btoa(binary)}`;
}

function assertSafeId(id: string, label: string): string {
  const trimmed = id.trim();
  if (!trimmed || !SAFE_ID_PATTERN.test(trimmed)) {
    throw new RazorpayApiError(`Invalid Razorpay ${label}`, 400);
  }
  return trimmed;
}

async function razorpayRequest<T>(
  credentials: RazorpayCredentials,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${RAZORPAY_API_BASE}${path}`, {
    method,
    headers: {
      Authorization: encodeBasicAuth(credentials),
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new RazorpayApiError(`Razorpay API request failed (${response.status})`, response.status);
  }

  return (await response.json()) as T;
}

export function razorpayCreateOrder(
  credentials: RazorpayCredentials,
  input: RazorpayOrderInput,
): Promise<RazorpayOrder> {
  return razorpayRequest<RazorpayOrder>(credentials, "POST", "/orders", input);
}

export function razorpayFetchOrder(
  credentials: RazorpayCredentials,
  orderId: string,
): Promise<RazorpayOrder> {
  const id = assertSafeId(orderId, "order id");
  return razorpayRequest<RazorpayOrder>(credentials, "GET", `/orders/${encodeURIComponent(id)}`);
}

export function razorpayFetchPayment(
  credentials: RazorpayCredentials,
  paymentId: string,
): Promise<RazorpayPayment> {
  const id = assertSafeId(paymentId, "payment id");
  return razorpayRequest<RazorpayPayment>(credentials, "GET", `/payments/${encodeURIComponent(id)}`);
}

export function razorpayCreatePlan(
  credentials: RazorpayCredentials,
  input: RazorpayPlanInput,
): Promise<RazorpayPlan> {
  return razorpayRequest<RazorpayPlan>(credentials, "POST", "/plans", input);
}

export function razorpayCreateSubscription(
  credentials: RazorpayCredentials,
  input: RazorpaySubscriptionInput,
): Promise<RazorpaySubscription> {
  return razorpayRequest<RazorpaySubscription>(credentials, "POST", "/subscriptions", input);
}

export function razorpayFetchSubscription(
  credentials: RazorpayCredentials,
  subscriptionId: string,
): Promise<RazorpaySubscription> {
  const id = assertSafeId(subscriptionId, "subscription id");
  return razorpayRequest<RazorpaySubscription>(
    credentials,
    "GET",
    `/subscriptions/${encodeURIComponent(id)}`,
  );
}
