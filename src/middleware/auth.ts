import type { Request, Response, NextFunction } from 'express';
import { verifySessionToken } from '../lib/session.ts';
import { getUserByUid } from '../db/queries.ts';

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  idCardNumber: string | null;
  phoneNumber: string | null;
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
  const payload = token ? verifySessionToken(token) : null;
  if (!payload) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  try {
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
      avatarUrl: user.avatarUrl,
    };
    next();
  } catch (error) {
    console.error('Authentication lookup failed:', error);
    res.status(500).json({ error: 'Unable to verify your session. Please try again.' });
  }
};
