export const API = import.meta.env.VITE_BACKEND || "http://localhost:3000"
export const VITE_BACKEND_SOCKET_IO = import.meta.env.VITE_BACKEND_SOCKET_IO || "http://localhost:3000"
export const API_IMAGES_BASE_URL = import.meta.env.VITE_BACKEND_IMAGES_BASE_URL || "http://localhost:3000"
export const FRONTEND_DOMAIN = import.meta.env.VITE_FRONTEND_DOMAIN || "http://localhost:5173"

export const iconStroke = 1.5;

export const supportEmail = "hi@uiflow.in";
export const appVersion = "1.8.0";

export const subscriptionAmount = 5;
export const subscriptionPrice = "$" + subscriptionAmount;

export const stripeProductSubscriptionId = import.meta.env.VITE_STRIPE_PRODUCT_SUBSCRIPTION_KEY;