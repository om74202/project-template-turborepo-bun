export function normalizeIdentifier(raw: string) {
  const value = raw.trim();

  if (value.includes("@")) {
    return value.toLowerCase();
  }

  return value.replace(/\s+/g, "");
}

export function getIdentifierType(identifier: string): "email" | "phone" {
  return identifier.includes("@") ? "email" : "phone";
}
