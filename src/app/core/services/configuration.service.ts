import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { adminApi } from './api-base';
import {
  AppSetting,
  CurrencyConfig,
  TaxRule,
  TaxRuleUpsert,
  SettingsMap,
} from '../models/configuration.model';

@Injectable({ providedIn: 'root' })
export class ConfigurationService {
  private http = inject(HttpClient);

  // ----- key/value settings -----
  listSettings(category?: string): Observable<AppSetting[]> {
    let params = new HttpParams();
    if (category) {
      params = params.set('category', category);
    }
    return this.http.get<AppSetting[]>(adminApi('config'), { params });
  }

  updateSettings(settings: SettingsMap): Observable<AppSetting[]> {
    return this.http.put<AppSetting[]>(adminApi('config'), { settings });
  }

  // ----- currencies -----
  listCurrencies(): Observable<CurrencyConfig[]> {
    return this.http.get<CurrencyConfig[]>(adminApi('config/currencies'));
  }

  toggleCurrency(code: string, enabled: boolean): Observable<CurrencyConfig> {
    return this.http.patch<CurrencyConfig>(
      adminApi(`config/currencies/${code}/toggle`),
      { enabled }
    );
  }

  setDefaultCurrency(code: string): Observable<CurrencyConfig[]> {
    return this.http.patch<CurrencyConfig[]>(
      adminApi(`config/currencies/${code}/default`),
      {}
    );
  }

  // ----- tax rules -----
  listTaxRules(): Observable<TaxRule[]> {
    return this.http.get<TaxRule[]>(adminApi('config/tax-rules'));
  }

  createTaxRule(body: TaxRuleUpsert): Observable<TaxRule> {
    return this.http.post<TaxRule>(adminApi('config/tax-rules'), body);
  }

  updateTaxRule(id: number, body: TaxRuleUpsert): Observable<TaxRule> {
    return this.http.put<TaxRule>(adminApi(`config/tax-rules/${id}`), body);
  }

  toggleTaxRule(id: number): Observable<TaxRule> {
    return this.http.patch<TaxRule>(
      adminApi(`config/tax-rules/${id}/toggle`),
      {}
    );
  }

  removeTaxRule(id: number): Observable<void> {
    return this.http.delete<void>(adminApi(`config/tax-rules/${id}`));
  }
}
