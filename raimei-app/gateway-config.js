// Public endpoint only. No Firebase credentials or provider secrets belong here.
export const raimeiGateway = Object.freeze({
  url: ""
});

export function isRaimeiGatewayConfigured() {
  if (!raimeiGateway.url) return false;
  try {
    const endpoint = new URL(raimeiGateway.url);
    return endpoint.protocol === "https:" &&
      endpoint.pathname === "/" &&
      !endpoint.search &&
      !endpoint.hash;
  } catch {
    return false;
  }
}
