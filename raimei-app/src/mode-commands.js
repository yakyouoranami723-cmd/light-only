// Operational commands are recognized only when the entire message is the keyword.
const COMMANDS = new Map([
  ["nightfall", "oto"],
  ["ナイトフォール", "oto"],
  ["daybreak", "automatic"],
  ["デイブレイク", "automatic"]
]);

export function parseModeCommand(message) {
  const token = String(message ?? "").trim().replace(/[。、！？!?.,]+$/g, "").trim();
  if (!token) return null;
  return COMMANDS.get(token.toLocaleLowerCase("en-US")) || null;
}
