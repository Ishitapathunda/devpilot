export interface User {
  id: string;
  email: string;
  createdAt: string;
}

export interface Project {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  repoPath: string | null;
  createdAt: string;
  updatedAt: string;
}
