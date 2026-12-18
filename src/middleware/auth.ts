import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/session.ts';
import { getUserByUid, upsertFirebaseUser } from '../db/queries.ts';

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  idCardNumber: string | null;
  phoneNumber: string | null;
  selectedAssistant: string;
  planTier: string;
  avatarUrl: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Please sign in first.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing token.' });
    return;
  }

  try {
    if (token.startsWith('aira.')) {
      const payload = verifySessionToken(token);
      if (!payload) {
        res.status(401).json({ error: 'Session expired. Please sign in again.' });
        return;
      }
      const user = await getUserByUid(payload.uid);
      if (!user) {
        res.status(401).json({ error: 'Account not found.' });
        return;
      }
      req.authUser = {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        idCardNumber: user.idCardNumber,
        phoneNumber: user.phoneNumber,
        selectedAssistant: user.selectedAssistant,
        planTier: user.planTier,
        avatarUrl: user.avatarUrl,
      };
      next();
      return;
    }

    const decoded = await adminAuth.verifyIdToken(token);
    const user = await upsertFirebaseUser({
      uid: decoded.uid,
      email: decoded.email ?? '',
      fullName: decoded.name ?? 'User',
      avatarUrl: typeof decoded.picture === 'string' ? decoded.picture : '',
    });
    req.authUser = {
      id: user.id,
      uid: user.uid,
      email: user.email,
      fullName: user.fullName,
      idCardNumber: user.idCardNumber,
      phoneNumber: user.phoneNumber,
      selectedAssistant: user.selectedAssistant,
      planTier: user.planTier,
      avatarUrl: user.avatarUrl,
    };
    next();
  } catch (error) {
    console.error('Authentication verification failed:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid credentials.' });
  }
};
