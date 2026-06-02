import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { adminApi } from './api-base';
import {
  SecurityOverview,
  IpRule,
  CreateIpRuleRequest,
  ApiKey,
  CreateApiKeyRequest,
  CreatedApiKey,
  GdprRequest,
  EncryptionFact,
  LoginActivityResult,
} from '../models/security';

@Injectable({ providedIn: 'root' })
export class SecurityService {
  private readonly http = inject(HttpClient);

  // --- Overview / encryption / sessions (login activity) ---
  overview(): Observable<SecurityOverview> {
    return this.http.get<SecurityOverview>(adminApi('/security/overview'));
  }

  encryption(): Observable<EncryptionFact[]> {
    return this.http.get<EncryptionFact[]>(adminApi('/security/encryption'));
  }

  loginActivity(limit = 25): Observable<LoginActivityResult> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<LoginActivityResult>(adminApi('/security/login-activity'), { params });
  }

  // --- IP rules ---
  listIpRules(): Observable<IpRule[]> {
    return this.http.get<IpRule[]>(adminApi('/ip-rules'));
  }

  createIpRule(body: CreateIpRuleRequest): Observable<IpRule> {
    return this.http.post<IpRule>(adminApi('/ip-rules'), body);
  }

  toggleIpRule(id: number): Observable<IpRule> {
    return this.http.put<IpRule>(adminApi(`/ip-rules/${id}/toggle`), {});
  }

  deleteIpRule(id: number): Observable<void> {
    return this.http.delete<void>(adminApi(`/ip-rules/${id}`));
  }

  // --- API keys ---
  listApiKeys(): Observable<ApiKey[]> {
    return this.http.get<ApiKey[]>(adminApi('/api-keys'));
  }

  createApiKey(body: CreateApiKeyRequest): Observable<CreatedApiKey> {
    return this.http.post<CreatedApiKey>(adminApi('/api-keys'), body);
  }

  revokeApiKey(id: number): Observable<ApiKey> {
    return this.http.put<ApiKey>(adminApi(`/api-keys/${id}/revoke`), {});
  }

  // --- GDPR requests ---
  listGdprRequests(): Observable<GdprRequest[]> {
    return this.http.get<GdprRequest[]>(adminApi('/gdpr-requests'));
  }

  approveGdpr(id: number): Observable<GdprRequest> {
    return this.http.put<GdprRequest>(adminApi(`/gdpr-requests/${id}/approve`), {});
  }

  rejectGdpr(id: number): Observable<GdprRequest> {
    return this.http.put<GdprRequest>(adminApi(`/gdpr-requests/${id}/reject`), {});
  }
}
