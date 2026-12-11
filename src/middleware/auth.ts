import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { roles, users } from '../db/schema.ts';

const SESSION_SECRET =
  process.env['SESSION_SECRET'] ||
  crypto.createHash('sha256').update(process.env['SQL_PASSWORD'] || 'nammablr-smart-parking-2026').digest('hex');

export interface AuthenticatedUser {
  id: number;
  uid: string;
  fullName: string;
  email: string;
  mobile: string;
  preferredLanguage: string;
  roleName: 'CUSTOMER' | 'OPERATOR' | 'ADMIN';
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

export function signSessionToken(userId: number, roleName: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      role: roleName,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `np_${payload}.${sig}`;
}

export function verifySessionToken(token: string): { sub: number; role: string } | null {
  if (!token.startsWith('np_')) return null;
  const raw = token.slice(3);
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub: number;
      role: string;
      exp: number;
    };
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return { sub: parsed.sub, role: parsed.role };
  } catch {
    return null;
  }
}

export async function upsertFirebaseUser(uid: string, email: string, name?: string): Promise<AuthenticatedUser> {
  const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (existing.length > 0) {
    const u = existing[0];
    return {
      id: u.id,
      uid: u.uid,
      fullName: u.fullName,
      email: u.email,
      mobile: u.mobile,
      preferredLanguage: u.preferredLanguage,
      roleName: u.roleName as 'CUSTOMER' | 'OPERATOR' | 'ADMIN',
    };
  }

  // Also check by email to link existing account
  if (email) {
    const byEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (byEmail.length > 0) {
      const [updated] = await db
        .update(users)
        .set({ uid })
        .where(eq(users.id, byEmail[0].id))
        .returning();
      return {
        id: updated.id,
        uid: updated.uid,
        fullName: updated.fullName,
        email: updated.email,
        mobile: updated.mobile,
        preferredLanguage: updated.preferredLanguage,
        roleName: updated.roleName as 'CUSTOMER' | 'OPERATOR' | 'ADMIN',
      };
    }
  }

  let customerRole = await db.select().from(roles).where(eq(roles.name, 'CUSTOMER')).limit(1);
  if (customerRole.length === 0) {
    customerRole = await db
      .insert(roles)
      .values({ name: 'CUSTOMER', description: 'Bengaluru Commuter / Parking Customer' })
      .onConflictDoNothing()
      .returning();
    if (customerRole.length === 0) {
      customerRole = await db.select().from(roles).where(eq(roles.name, 'CUSTOMER')).limit(1);
    }
  }

  const [created] = await db
    .insert(users)
    .values({
      uid,
      fullName: name || email.split('@')[0] || 'Bengaluru Commuter',
      email: email || `${uid}@nammablr.in`,
      mobile: '+919900000000',
      preferredLanguage: 'kn',
      roleId: customerRole[0].id,
      roleName: 'CUSTOMER',
    })
    .returning();

  return {
    id: created.id,
    uid: created.uid,
    fullName: created.fullName,
    email: created.email,
    mobile: created.mobile,
    preferredLanguage: created.preferredLanguage,
    roleName: created.roleName as 'CUSTOMER' | 'OPERATOR' | 'ADMIN',
  };
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  // 1. Check signed session token (Email/Mobile + Password login)
  if (token.startsWith('np_')) {
    const verified = verifySessionToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Unauthorized: Session expired or invalid' });
      return;
    }
    try {
      const found = await db.select().from(users).where(eq(users.id, verified.sub)).limit(1);
      if (found.length === 0) {
        res.status(401).json({ error: 'Unauthorized: Account not found' });
        return;
      }
      const u = found[0];
      req.authUser = {
        id: u.id,
        uid: u.uid,
        fullName: u.fullName,
        email: u.email,
        mobile: u.mobile,
        preferredLanguage: u.preferredLanguage,
        roleName: u.roleName as 'CUSTOMER' | 'OPERATOR' | 'ADMIN',
      };
      next();
      return;
    } catch (err) {
      console.error('Session DB lookup failed:', err);
      res.status(500).json({ error: 'Authentication verification failed' });
      return;
    }
  }

  // 2. Check Firebase ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const user = await upsertFirebaseUser(decoded.uid, decoded.email ?? '', decoded.name);
    req.authUser = user;
    next();
    return;
  } catch (err) {
    console.error('Firebase token verification failed:', err);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export const requireRole = (allowedRoles: Array<'CUSTOMER' | 'OPERATOR' | 'ADMIN'>) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser || !allowedRoles.includes(req.authUser.roleName)) {
      res.status(403).json({ error: 'Forbidden: Insufficient role permissions' });
      return;
    }
    next();
  };
};
