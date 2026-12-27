export function validate(env: Record<string, unknown>) {
  const PORT = Number(env.PORT ?? 4000);
  const MONGODB_URI = String(
    env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/travel_booking",
  );
  const CORS_ORIGIN = String(env.CORS_ORIGIN ?? "http://localhost:5173");
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535)
    throw Error("Invalid PORT");
  if (!/^mongodb(\+srv)?:\/\/.+/.test(MONGODB_URI))
    throw Error("Invalid MONGODB_URI");
  if (
    !/^https?:\/\//.test(CORS_ORIGIN) ||
    new URL(CORS_ORIGIN).origin !== CORS_ORIGIN
  )
    throw Error("Expected a URL origin for CORS_ORIGIN");
  return { ...env, PORT, MONGODB_URI, CORS_ORIGIN };
}
