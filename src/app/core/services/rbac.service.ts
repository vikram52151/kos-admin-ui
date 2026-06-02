import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AssignRoleRequest,
  CreateRoleRequest,
  RbacPermission,
  RbacRole,
  UpdateRolePermissionsRequest,
  UpdateRoleRequest
} from '../models/rbac';
import { adminApi } from './api-base';

@Injectable({ providedIn: 'root' })
export class RbacService {
  private readonly http = inject(HttpClient);

  /** Static permission catalog (seeded reference data). */
  permissions(): Observable<RbacPermission[]> {
    return this.http.get<RbacPermission[]>(adminApi('/rbac/permissions'));
  }

  roles(): Observable<RbacRole[]> {
    return this.http.get<RbacRole[]>(adminApi('/rbac/roles'));
  }

  role(id: number): Observable<RbacRole> {
    return this.http.get<RbacRole>(adminApi(`/rbac/roles/${id}`));
  }

  createRole(body: CreateRoleRequest): Observable<RbacRole> {
    return this.http.post<RbacRole>(adminApi('/rbac/roles'), body);
  }

  updateRole(id: number, body: UpdateRoleRequest): Observable<RbacRole> {
    return this.http.put<RbacRole>(adminApi(`/rbac/roles/${id}`), body);
  }

  deleteRole(id: number): Observable<void> {
    return this.http.delete<void>(adminApi(`/rbac/roles/${id}`));
  }

  updateRolePermissions(id: number, body: UpdateRolePermissionsRequest): Observable<RbacRole> {
    return this.http.put<RbacRole>(adminApi(`/rbac/roles/${id}/permissions`), body);
  }

  assignRole(body: AssignRoleRequest): Observable<void> {
    return this.http.post<void>(adminApi('/rbac/assign'), body);
  }
}
