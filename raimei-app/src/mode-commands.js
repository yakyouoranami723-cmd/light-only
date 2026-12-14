// Secret operational commands are recognized only when the entire message is the keyword.
const COMMANDS = new Map([
  ["nightfall", "oto"],
  ["ナイトフォール", "oto"],
  ["daybreak", "auto"],
  ["デイブレイク", "auto"]
]);

export function parseModeCommand(message) {
  const token = String(message ?? "").trim();
  if (!token) return null;
  return COMMANDS.get(token.toLocaleLowerCase("en-US")) || null;
}
