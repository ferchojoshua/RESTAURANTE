import ApiClient from "../helpers/ApiClient";
import axios from "axios";
import { API } from "../config/config";
import { clearUserDetailsInLocalStorage } from "../helpers/UserDetails";
import useSWR from "swr";

export async function signIn(username, password) {
    axios.defaults.withCredentials = true;
    try {
        const response = await axios.post(`${API}/api/v1/auth/signin`, {
            username, password
        });

        return response;
    } catch (error) {
        throw error;
    }
}

export async function signUp(biz_name, username, password) {
    axios.defaults.withCredentials = true;
    try {
        const response = await axios.post(`${API}/api/v1/auth/signup`, {
            biz_name, username, password
        });

        return response;
    } catch (error) {
        throw error;
    }
}

export async function signOut() {
    axios.defaults.withCredentials = true;
    try {
        const response = await ApiClient.post(`${API}/api/v1/auth/signout`);

        clearUserDetailsInLocalStorage();

        return response;
    } catch (error) {
        throw error;
    }
}

export async function forgotPassword(email) {
    axios.defaults.withCredentials = true;
    try {
        const response = await axios.post(`${API}/api/v1/auth/forgot-password`, {
            username: email
        });

        return response;
    } catch (error) {
        throw error;
    }
}

export async function resetPassword(token, password) {
    axios.defaults.withCredentials = true;
    try {
        const response = await axios.post(`${API}/api/v1/auth/reset-password/${token}`, {
            password
        });

        return response;
    } catch (error) {
        throw error;
    }
}

export async function getStripeSubscriptionURL(productLookupKey) {
    axios.defaults.withCredentials = true;
    try {
        const response = await ApiClient.post(`${API}/api/v1/auth/stripe-product-lookup`, {
            id: productLookupKey
        });
        return response;
    } catch (error) {
        throw error;
    }
}


const fetcher = (url) => ApiClient.get(url).then((res) => res.data);

export function useSubscriptionDetails() {
  const APIURL = `/api/v1/auth/subscription-details`;
  const { data, error, isLoading } = useSWR(APIURL, fetcher);
  return {
    data,
    error,
    isLoading,
    APIURL,
  };
}

export async function cancelSubscription(subscriptionId) {
    axios.defaults.withCredentials = true;
    try {
        const response = await ApiClient.post(`${API}/api/v1/auth/cancel-subscription`, {
            id: subscriptionId
        });
        return response;
    } catch (error) {
        throw error;
    }
}