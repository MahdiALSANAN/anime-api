export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { enableLogPersistence } = await import("@/lib/observability/persist");
    enableLogPersistence();
  }
}
