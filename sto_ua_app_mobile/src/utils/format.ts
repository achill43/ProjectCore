/** Up to two capital letters for an avatar: "ОК" for Олена Коваленко. */
export const initials = (...parts: (string | null | undefined)[]): string =>
  parts
    .map((part) => part?.trim().charAt(0) ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2);
