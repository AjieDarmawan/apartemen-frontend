export type Booking = {
  id: string;
  code: string;
  status: string;
  startDate: string;
  endDate: string;
  version: number;
  total: number;
  unit: { number: string };
  guest: { fullName: string };
};

export type Guest = { id: string; fullName: string; status: string; phone: string; email?: string; address?: string; notes?: string };
export type Unit = { id: string; number: string; status: string };
export type Quote = {
  breakdown?: { name: string; nights: number; rate: number; percent: number }[];
  discount: number;
  additionalCharges: number;
  endDate: string;
  nights: number;
  subtotal: number;
  deposit: number;
  total: number;
  available: boolean;
  reason: string | null;
  approvalRequired: boolean;
};
