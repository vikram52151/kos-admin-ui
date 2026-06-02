export interface RbacPermission {
  id: number;
  key: string;
  name: string;
  description: string;
  category: string;
}

export interface RbacRole {
  id: number;
  key: string;
  name: string;
  description: string | null;
  color: string;
  system: boolean;
  userCount: number;
  permissions: string[];
  createdAt: string;
}

export interface CreateRoleRequest {
  name: string;
  description?: string | null;
  color?: string | null;
  permissions: string[];
}

export interface UpdateRoleRequest {
  name: string;
  description?: string | null;
  color?: string | null;
  permissions: string[];
}

export interface UpdateRolePermissionsRequest {
  permissions: string[];
}

export interface AssignRoleRequest {
  adminUserId: number;
  roleId: number;
}
