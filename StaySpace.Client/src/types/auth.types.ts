export type UserRole = 'SuperAdmin' | 'Owner' | 'Tenant' | 'Seeker' | 'Police';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

