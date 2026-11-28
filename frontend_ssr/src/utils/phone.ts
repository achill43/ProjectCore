export function formatPhoneNumber(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";

  let normalized = digits;
  if (normalized.startsWith("0")) {
    normalized = "380" + normalized.slice(1);
  } else if (!normalized.startsWith("380")) {
    normalized = "380" + normalized;
  }
  normalized = normalized.slice(0, 12);

  const part1 = normalized.slice(3, 5);
  const part2 = normalized.slice(5, 8);
  const part3 = normalized.slice(8, 10);
  const part4 = normalized.slice(10, 12);

  let result = `+${normalized.slice(0, 3)}`;
  if (part1) result += ` ${part1}`;
  if (part2) result += ` ${part2}`;
  if (part3) result += ` ${part3}`;
  if (part4) result += ` ${part4}`;
  return result;
}

export function stripPhoneNumberMask(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}
