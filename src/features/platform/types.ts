export interface CompanyRow {
  id: string; code: string; name: string; businessType: string; picName: string | null; email: string | null; phone: string | null; address: string | null; timezone: string;
  status: 'TRIAL' | 'ACTIVE' | 'SUSPENDED' | 'INACTIVE'; createdAt: string;
  subscription: Subscription | null;
  usage: { properties: number; units: number; users: number; lastLoginAt: string | null };
}
export interface Plan { id: string; name: string; unitQuota: number | null; userQuota: number | null; priceMonthly: number; features: string[]; isActive: boolean; subscriptions: number }
export interface Subscription {
  id: string; planId: string; plan: string; status: 'TRIAL' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED'; startsAt: string; endsAt: string;
  trialEndsAt: string | null; customUnitQuota: number | null; unitQuota: number | null; userQuota: number | null; priceMonthly: number;
}
