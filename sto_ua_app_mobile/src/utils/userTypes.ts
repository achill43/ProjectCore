// The backend's UserType (models/users.py), as on the web (src/utils/userTypes.ts).
export type UserType = 'user' | 'sto' | 'admin';

export const USER_TYPE_LABELS: Record<UserType, string> = {
  user: 'Користувач',
  sto: 'Власник СТО',
  admin: 'Адміністратор',
};

// Admin is granted, never chosen: the profile routes refuse it.
export const SELECTABLE_USER_TYPES: UserType[] = ['user', 'sto'];
