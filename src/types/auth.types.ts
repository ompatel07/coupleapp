export interface Partner {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  photoUrl?: string; // KEEP this if existing code relies on it
  avatar?: string;
  partner?: Partner;
  relationshipStartDate?: string;
  coupleId?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  name: string;
  relationshipStartDate?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface InviteResponse {
  invite: {
    code: string;
  }
}
