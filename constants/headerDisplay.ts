/** Shown in headers when no customer name is stored */
export const VALUED_CUSTOMER = 'Valued Customer';

export function customerDisplayName(name: string | null | undefined): string {
  const t = String(name ?? '').trim();
  return t.length > 0 ? t : VALUED_CUSTOMER;
}
