// Memoized read of the signed-in session for client code that needs
// the user / tenant ids (cache seeding, offline queue). One fetch per
// page load — the dashboard layout's CacheBootstrap warms it up.

let sessionPromise = null;

export async function getClientSession() {
  if (typeof window === "undefined") {
    return null;
  }

  if (!sessionPromise) {
    sessionPromise = fetch("/api/auth/session")
      .then((response) => response.json())
      .then((data) => {
        if (!data?.authenticated) {
          return null;
        }

        return {
          userId: data.user.id,

          tenantId: data.activeTenantId,
        };
      })
      .catch(() => null);
  }

  return sessionPromise;
}

export function resetClientSession() {
  sessionPromise = null;
}
