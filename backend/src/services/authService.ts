import jwt from 'jsonwebtoken';

export type UserRole = 'customer' | 'restaurant_admin' | 'super_admin';

interface TokenPayload {
  id: string;
  role: UserRole;
  restaurantId?: string;
}

const getSecretByRole = (role: UserRole): string => {
  switch (role) {
    case 'super_admin': return process.env.JWT_SUPER_ADMIN_SECRET || 'super-key';
    case 'restaurant_admin': return process.env.JWT_RESTAURANT_SECRET || 'res-key';
    case 'customer': return process.env.JWT_CUSTOMER_SECRET || 'cust-key';
    default: return process.env.JWT_SECRET || 'default-key';
  }
};

export const authService = {
  /**
   * Generates a JWT token using role-specific secret
   */
  generateToken(payload: TokenPayload): string {
    const secret = getSecretByRole(payload.role);
    const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
    
    return jwt.sign(payload, secret, { expiresIn });
  },

  /**
   * Verifies a JWT token based on the expected role and its specific secret
   */
  verifyToken(token: string, expectedRole: UserRole): TokenPayload {
    try {
      const secret = getSecretByRole(expectedRole);
      return jwt.verify(token, secret) as TokenPayload;
    } catch (error) {
      throw new Error(`Invalid or expired ${expectedRole} token`);
    }
  }
};
