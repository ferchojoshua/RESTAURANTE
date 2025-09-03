export function isUserAuthenticated() {
    const restroAuthenticated = document.cookie.includes("restroprosaas__authenticated=");
    return restroAuthenticated;
}