export interface CompanyRow {
  id: string; code: string; name: string; businessType: string; picName: string | null; email: string | null; phone: string | null; address: string | null;
  status: 'TRIAL' | 'ACTIVE' | 'SUSPENDED' | 'INACTIVE'; createdAt: string;
  subscription: { id: string; plan: string; status: string; startsAt: string; endsAt: string; unitQuota: number | null; userQuota: number | null; priceMonthly: number } | null;
  usage: { properties: number; units: number; users: number; lastLoginAt: string | null };
}
export interface Plan { id: string; name: string; unitQuota: number | null; userQuota: number | null; priceMonthly: number; features: string[]; isActive: boolean; subscriptions: number }
