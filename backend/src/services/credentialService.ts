export const generateUsername = (restaurantName: string): string => {
  const clean = restaurantName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 12);
  const suffix = Math.random().toString(36).slice(2, 6);
  // All-lowercase domain so copy/paste matches login regardless of letter casing
  return `${clean}_${suffix}@isurueats.lk`;
};

export const generatePassword = (): string => {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
  let password = '';
  
  // Ensure at least one of each type
  password += 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 21)]; // uppercase
  password += 'abcdefghjkmnpqrstuvwxyz'[Math.floor(Math.random() * 21)]; // lowercase
  password += '23456789'[Math.floor(Math.random() * 8)]; // number
  password += '!@#$'[Math.floor(Math.random() * 4)]; // special
  
  // Fill rest
  for (let i = 4; i < 12; i++) {
    password += chars[Math.floor(Math.random() * chars.length)];
  }
  
  // Shuffle
  return password.split('').sort(() => Math.random() - 0.5).join('');
};
