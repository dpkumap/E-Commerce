export type UserRole = 'user' | 'admin';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  tv?: number;
}
