function clean(value) {
  if (value === undefined || value === null || value === "") return null;
  return typeof value === "string" ? value.trim() : value;
}

function formatDateTime(value) {
  if (!value) return null;
  const str = String(value);
  return str.includes("T")
    ? str.replace("T", " ").slice(0, 19)
    : str.slice(0, 19);
}

function toInteger(value) {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

function toNonNegativeInteger(value, fallback = 0) {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.trunc(parsed);
}

function actorName(user) {
  return (user && (user.full_name || user.username)) || "System";
}

function normalizeText(value) {
  return String(value ?? "").trim();
}

module.exports = {
  clean,
  formatDateTime,
  toInteger,
  toNonNegativeInteger,
  actorName,
  normalizeText,
};