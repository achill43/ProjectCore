// Turns an axios failure into a message that can be shown to the user.
// The backend answers errors as { error_code, error_message }.
export const describeError = (error: any, fallback: string): string => {
  if (error.response) {
    console.error("❌ Server error:", error.response.data);
    return error.response.data?.error_message || fallback;
  }
  console.error("❌ Request error:", error);
  return "Не вдалося з'єднатися з сервером.";
};
