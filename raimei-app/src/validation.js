export function validateEmail(value) {
  const email = String(value ?? "").trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validatePassword(value) {
  const password = String(value ?? "");
  return password.length >= 8 && password.length <= 128;
}

export function validateDisplayName(value) {
  const name = String(value ?? "").trim();
  return name.length >= 1 && name.length <= 80;
}

export function validateJoinMessage(value) {
  return String(value ?? "").length <= 1000;
}
