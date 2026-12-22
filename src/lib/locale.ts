export function formatIstTimestamp(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return String(date);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d) + ' IST';
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function isValidIndianVehicleReg(reg: string): boolean {
  return /^[A-Z]{2}[-\s]?[0-9]{1,2}[-\s]?[A-Z]{1,3}[-\s]?[0-9]{3,4}$/.test(reg.trim().toUpperCase());
}

export function canSlotFitCategory(slotCat: string, requestedCat: string): boolean {
  if (slotCat === requestedCat) return true;
  if (slotCat === 'SUV') return ['HATCHBACK', 'SEDAN', 'SUV'].includes(requestedCat);
  if (slotCat === 'SEDAN') return ['HATCHBACK', 'SEDAN'].includes(requestedCat);
  return false;
}
