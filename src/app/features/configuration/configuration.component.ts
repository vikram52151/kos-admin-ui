import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ConfigurationService } from '../../core/services/configuration.service';
import {
  AppSetting,
  CurrencyConfig,
  SettingsMap,
  TaxRule,
  TaxRuleUpsert,
} from '../../core/models/configuration.model';
import { AdminAuthService } from '../../core/auth/admin-auth.service';

interface TabDef {
  id: string;
  label: string;
}

@Component({
  selector: 'app-configuration',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './configuration.component.html',
  styleUrls: ['./configuration.component.scss'],
})
export class ConfigurationComponent implements OnInit {
  private service = inject(ConfigurationService);
  private auth = inject(AdminAuthService);

  // Config is sensitive: writes are SUPER_ADMIN only (mirrors backend @PreAuthorize).
  canWrite = computed(() => this.auth.user()?.role === 'SUPER_ADMIN');

  activeTab = signal<string>('global');

  tabs: TabDef[] = [
    { id: 'global', label: 'Global Settings' },
    { id: 'currency', label: 'Currency' },
    { id: 'tax', label: 'Tax Settings' },
    { id: 'branding', label: 'Branding' },
    { id: 'timezone', label: 'Timezone' },
    { id: 'storage', label: 'Storage' },
  ];

  loading = signal<boolean>(false);
  saving = signal<boolean>(false);
  error = signal<string | null>(null);
  saveSuccess = signal<boolean>(false);

  // ── Global Settings ──
  globalSettings = signal({
    platformName: 'KitchenOS',
    supportEmail: 'support@kitchenos.com',
    defaultLanguage: 'en-IN',
    trialDays: 14,
    maxUsersPerTenant: 100,
    apiRateLimitPerMin: 1000,
    sessionTimeout: 30,
    maintenanceMode: false,
    allowSignup: true,
    webhooksEnabled: true,
    analyticsEnabled: true,
    debugMode: false,
  });

  languageOptions = [
    { code: 'en-IN', label: 'English (India)' },
    { code: 'en-US', label: 'English (US)' },
    { code: 'hi-IN', label: 'Hindi' },
    { code: 'ta-IN', label: 'Tamil' },
    { code: 'te-IN', label: 'Telugu' },
    { code: 'ar', label: 'Arabic' },
  ];

  // ── Currency display format ──
  currencySettings = signal({
    decimalPlaces: 2,
    thousandSeparator: ',',
    decimalSeparator: '.',
    symbolPosition: 'before',
  });

  // ── Tax behaviour ──
  taxSettings = signal({
    taxInclusive: false,
    showTaxOnBill: true,
    autoCalculate: true,
    roundingMethod: 'round',
  });

  // ── Branding ──
  branding = signal({
    companyName: 'KitchenOS',
    tagline: 'Smart Restaurant Management',
    footerText: '(c) 2026 KitchenOS. All rights reserved.',
    primaryColor: '#2563EB',
    secondaryColor: '#7C3AED',
    accentColor: '#16A34A',
    fontFamily: 'Segoe UI',
    borderRadius: '8',
    logoUrl: '',
    faviconUrl: '',
  });

  fontOptions = ['Segoe UI', 'Inter', 'Roboto', 'Open Sans', 'Poppins', 'Lato'];

  // ── Timezone ──
  timezoneSettings = signal({
    defaultTimezone: 'Asia/Kolkata',
    dateFormat: 'DD/MM/YYYY',
    timeFormat: '12h',
    firstDayOfWeek: 'Monday',
    fiscalYearStart: 'April',
  });

  timezones = [
    { value: 'Asia/Kolkata', label: '(IST +5:30) India Standard Time' },
    { value: 'Asia/Dubai', label: '(GST +4:00) Gulf Standard Time' },
    { value: 'Asia/Singapore', label: '(SGT +8:00) Singapore Time' },
    { value: 'Asia/Kuala_Lumpur', label: '(MYT +8:00) Malaysia Time' },
    { value: 'Asia/Riyadh', label: '(AST +3:00) Arabia Standard Time' },
    { value: 'Europe/London', label: '(GMT +0:00) Greenwich Mean Time' },
    { value: 'America/New_York', label: '(EST -5:00) Eastern Standard Time' },
    { value: 'America/Chicago', label: '(CST -6:00) Central Standard Time' },
    { value: 'Australia/Sydney', label: '(AEDT +11:00) Australian Eastern' },
  ];

  dateFormats = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD-MMM-YYYY'];

  // ── Storage (config persisted; usage figures are N/A — no metering) ──
  storageConfig = signal({
    provider: 'AWS S3',
    bucket: 'kitchenos-prod-assets',
    region: 'ap-south-1',
    maxFileSizeMB: 25,
  });

  storageProviders = ['AWS S3', 'Google Cloud Storage', 'Azure Blob', 'Cloudflare R2'];

  currencies = signal<CurrencyConfig[]>([]);
  taxRules = signal<TaxRule[]>([]);

  // Tax modal
  showTaxModal = signal<boolean>(false);
  newTaxRule = signal<TaxRuleUpsert>(this.emptyTaxRule());

  // ── Derived ──
  enabledCurrencyCount = computed(
    () => this.currencies().filter((c) => c.enabled).length
  );

  currencyPreview = computed(() => {
    const s = this.currencySettings();
    const before = s.symbolPosition === 'before' ? '₹' : '';
    const after = s.symbolPosition === 'after' ? ' ₹' : '';
    return `${before}1${s.thousandSeparator}234${s.decimalSeparator}56${after}`;
  });

  ngOnInit(): void {
    this.loadAll();
  }

  setActiveTab(tabId: string): void {
    this.activeTab.set(tabId);
  }

  private loadAll(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.listSettings().subscribe({
      next: (rows) => {
        this.applySettings(rows);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set('Failed to load settings');
        this.loading.set(false);
        console.error(err);
      },
    });
    this.service.listCurrencies().subscribe({
      next: (rows) => this.currencies.set(rows),
      error: (err) => console.error(err),
    });
    this.service.listTaxRules().subscribe({
      next: (rows) => this.taxRules.set(rows),
      error: (err) => console.error(err),
    });
  }

  private applySettings(rows: AppSetting[]): void {
    const map = new Map(rows.map((r) => [r.key, r.value ?? '']));
    const str = (k: string, fallback = '') => map.get(k) ?? fallback;
    const bool = (k: string, fallback = false) =>
      map.has(k) ? map.get(k) === 'true' : fallback;
    const num = (k: string, fallback = 0) => {
      const v = map.get(k);
      const n = v != null ? Number(v) : NaN;
      return Number.isFinite(n) ? n : fallback;
    };

    this.globalSettings.set({
      platformName: str('global.platformName', 'KitchenOS'),
      supportEmail: str('global.supportEmail'),
      defaultLanguage: str('global.defaultLanguage', 'en-IN'),
      trialDays: num('global.trialDays', 14),
      maxUsersPerTenant: num('global.maxUsersPerTenant', 100),
      apiRateLimitPerMin: num('global.apiRateLimitPerMin', 1000),
      sessionTimeout: num('global.sessionTimeout', 30),
      maintenanceMode: bool('global.maintenanceMode'),
      allowSignup: bool('global.allowSignup', true),
      webhooksEnabled: bool('global.webhooksEnabled', true),
      analyticsEnabled: bool('global.analyticsEnabled', true),
      debugMode: bool('global.debugMode'),
    });

    this.currencySettings.set({
      decimalPlaces: num('currency.decimalPlaces', 2),
      thousandSeparator: str('currency.thousandSeparator', ','),
      decimalSeparator: str('currency.decimalSeparator', '.'),
      symbolPosition: str('currency.symbolPosition', 'before'),
    });

    this.taxSettings.set({
      taxInclusive: bool('tax.taxInclusive'),
      showTaxOnBill: bool('tax.showTaxOnBill', true),
      autoCalculate: bool('tax.autoCalculate', true),
      roundingMethod: str('tax.roundingMethod', 'round'),
    });

    this.branding.set({
      companyName: str('branding.companyName', 'KitchenOS'),
      tagline: str('branding.tagline'),
      footerText: str('branding.footerText'),
      primaryColor: str('branding.primaryColor', '#2563EB'),
      secondaryColor: str('branding.secondaryColor', '#7C3AED'),
      accentColor: str('branding.accentColor', '#16A34A'),
      fontFamily: str('branding.fontFamily', 'Segoe UI'),
      borderRadius: str('branding.borderRadius', '8'),
      logoUrl: str('branding.logoUrl'),
      faviconUrl: str('branding.faviconUrl'),
    });

    this.timezoneSettings.set({
      defaultTimezone: str('timezone.defaultTimezone', 'Asia/Kolkata'),
      dateFormat: str('timezone.dateFormat', 'DD/MM/YYYY'),
      timeFormat: str('timezone.timeFormat', '12h'),
      firstDayOfWeek: str('timezone.firstDayOfWeek', 'Monday'),
      fiscalYearStart: str('timezone.fiscalYearStart', 'April'),
    });

    this.storageConfig.set({
      provider: str('storage.provider', 'AWS S3'),
      bucket: str('storage.bucket'),
      region: str('storage.region'),
      maxFileSizeMB: num('storage.maxFileSizeMB', 25),
    });
  }

  /** Build the key/value map for the currently active settings-backed tab. */
  private currentSettingsMap(): SettingsMap | null {
    switch (this.activeTab()) {
      case 'global': {
        const g = this.globalSettings();
        return {
          'global.platformName': g.platformName,
          'global.supportEmail': g.supportEmail,
          'global.defaultLanguage': g.defaultLanguage,
          'global.trialDays': String(g.trialDays),
          'global.maxUsersPerTenant': String(g.maxUsersPerTenant),
          'global.apiRateLimitPerMin': String(g.apiRateLimitPerMin),
          'global.sessionTimeout': String(g.sessionTimeout),
          'global.maintenanceMode': String(g.maintenanceMode),
          'global.allowSignup': String(g.allowSignup),
          'global.webhooksEnabled': String(g.webhooksEnabled),
          'global.analyticsEnabled': String(g.analyticsEnabled),
          'global.debugMode': String(g.debugMode),
        };
      }
      case 'currency': {
        const c = this.currencySettings();
        return {
          'currency.decimalPlaces': String(c.decimalPlaces),
          'currency.thousandSeparator': c.thousandSeparator,
          'currency.decimalSeparator': c.decimalSeparator,
          'currency.symbolPosition': c.symbolPosition,
        };
      }
      case 'tax': {
        const t = this.taxSettings();
        return {
          'tax.taxInclusive': String(t.taxInclusive),
          'tax.showTaxOnBill': String(t.showTaxOnBill),
          'tax.autoCalculate': String(t.autoCalculate),
          'tax.roundingMethod': t.roundingMethod,
        };
      }
      case 'branding': {
        const b = this.branding();
        return {
          'branding.companyName': b.companyName,
          'branding.tagline': b.tagline,
          'branding.footerText': b.footerText,
          'branding.primaryColor': b.primaryColor,
          'branding.secondaryColor': b.secondaryColor,
          'branding.accentColor': b.accentColor,
          'branding.fontFamily': b.fontFamily,
          'branding.borderRadius': b.borderRadius,
          'branding.logoUrl': b.logoUrl,
          'branding.faviconUrl': b.faviconUrl,
        };
      }
      case 'timezone': {
        const t = this.timezoneSettings();
        return {
          'timezone.defaultTimezone': t.defaultTimezone,
          'timezone.dateFormat': t.dateFormat,
          'timezone.timeFormat': t.timeFormat,
          'timezone.firstDayOfWeek': t.firstDayOfWeek,
          'timezone.fiscalYearStart': t.fiscalYearStart,
        };
      }
      case 'storage': {
        const s = this.storageConfig();
        return {
          'storage.provider': s.provider,
          'storage.bucket': s.bucket,
          'storage.region': s.region,
          'storage.maxFileSizeMB': String(s.maxFileSizeMB),
        };
      }
      default:
        return null;
    }
  }

  saveSettings(): void {
    if (!this.canWrite()) return;
    const map = this.currentSettingsMap();
    if (!map) {
      this.flashSuccess();
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.service.updateSettings(map).subscribe({
      next: (rows) => {
        this.applySettings(rows);
        this.saving.set(false);
        this.flashSuccess();
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set('Save failed');
        console.error(err);
      },
    });
  }

  private flashSuccess(): void {
    this.saveSuccess.set(true);
    setTimeout(() => this.saveSuccess.set(false), 3000);
  }

  // ── Currency (immediate persistence via dedicated endpoints) ──
  toggleCurrency(c: CurrencyConfig): void {
    if (!this.canWrite() || c.isDefault) return;
    this.service.toggleCurrency(c.code, !c.enabled).subscribe({
      next: (updated) =>
        this.currencies.update((list) =>
          list.map((x) => (x.code === updated.code ? updated : x))
        ),
      error: (err) => console.error(err),
    });
  }

  setDefaultCurrency(code: string): void {
    if (!this.canWrite()) return;
    this.service.setDefaultCurrency(code).subscribe({
      next: (rows) => this.currencies.set(rows),
      error: (err) => console.error(err),
    });
  }

  // ── Tax rules (immediate persistence via dedicated endpoints) ──
  openTaxModal(): void {
    this.newTaxRule.set(this.emptyTaxRule());
    this.showTaxModal.set(true);
  }

  closeTaxModal(): void {
    this.showTaxModal.set(false);
  }

  addTaxRule(): void {
    if (!this.canWrite()) return;
    const rule = this.newTaxRule();
    if (!rule.name?.trim() || !rule.region?.trim()) return;
    this.service
      .createTaxRule({
        name: rule.name.trim(),
        rate: Number(rule.rate) || 0,
        region: rule.region.trim(),
        appliesTo: rule.appliesTo?.trim() || 'All Items',
        active: rule.active ?? true,
      })
      .subscribe({
        next: (created) => {
          this.taxRules.update((list) => [...list, created]);
          this.showTaxModal.set(false);
          this.newTaxRule.set(this.emptyTaxRule());
        },
        error: (err) => {
          this.error.set('Failed to add tax rule');
          console.error(err);
        },
      });
  }

  toggleTaxRule(rule: TaxRule): void {
    if (!this.canWrite()) return;
    this.service.toggleTaxRule(rule.id).subscribe({
      next: (updated) =>
        this.taxRules.update((list) =>
          list.map((r) => (r.id === updated.id ? updated : r))
        ),
      error: (err) => console.error(err),
    });
  }

  deleteTaxRule(rule: TaxRule): void {
    if (!this.canWrite()) return;
    if (!confirm(`Delete tax rule "${rule.name}"?`)) return;
    this.service.removeTaxRule(rule.id).subscribe({
      next: () =>
        this.taxRules.update((list) => list.filter((r) => r.id !== rule.id)),
      error: (err) => console.error(err),
    });
  }

  private emptyTaxRule(): TaxRuleUpsert {
    return { name: '', rate: 0, region: '', appliesTo: '', active: true };
  }
}
