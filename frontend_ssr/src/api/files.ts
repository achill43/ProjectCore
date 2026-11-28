import { BASE_URL } from "./axios";

// The backend returns uploaded files as paths on its own origin ("/files/…").
// The page is served from another one, so a bare path would load from the
// wrong host. An absolute URL, such as a blob: preview, is kept as it is.
export const fileUrl = (path: string): string => new URL(path, BASE_URL).href;

// Requests that carry a file outlast the axios instance's 5-second default:
// this allows for sending the largest file a route takes over a slow
// connection.
export const IMAGE_UPLOAD_TIMEOUT_MS = 30000; // a 5 MB photo or image
