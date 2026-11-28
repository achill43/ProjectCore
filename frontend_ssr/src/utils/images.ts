// The same limits as utils/images.validate_image on the backend, so an
// obviously wrong file is turned down before the whole form is sent.
const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB

// The texts below are built from the limits, so they cannot drift apart.
const toMegabytes = (bytes: number): number => bytes / (1024 * 1024);

// For the file input's `accept`, so the picker offers only these files.
export const IMAGE_ACCEPT = IMAGE_EXTENSIONS.join(",");
export const IMAGE_HINT = `PNG, JPG або WEBP, до ${toMegabytes(MAX_IMAGE_SIZE)} МБ`;

// Returns the message to show, or "" when the file may be sent.
export const validateImageFile = (
  file: File,
  maxSize: number = MAX_IMAGE_SIZE
): string => {
  const name = file.name.toLowerCase();
  if (!IMAGE_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return "Зображення має бути у форматі PNG, JPG або WEBP!";
  }
  if (file.size > maxSize) {
    return `Зображення не може бути більшим за ${toMegabytes(maxSize)} МБ!`;
  }
  return "";
};
