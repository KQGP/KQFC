import { SignJWT, jwtVerify } from 'jose';
import crypto from 'crypto';

const key = () => new TextEncoder().encode(process.env.JWT_SECRET!);

/** HMAC-SHA256 (HS256) signed pass token: this exact string is what the QR code contains. */
export const signPassToken = (serial: string) =>
  new SignJWT({ sn: serial }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().sign(key());

export async function verifyPassToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ['HS256'] });
    return typeof payload.sn === 'string' ? payload.sn : null;
  } catch { return null; }
}

export const signCashierSession = (restaurantId: string, remember = false) =>
  new SignJWT({ rid: restaurantId }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(remember ? '30d' : '12h').sign(key());

export async function cashierFromCookie(cookie?: string): Promise<string | null> {
  if (!cookie) return null;
  try {
    const { payload } = await jwtVerify(cookie, key(), { algorithms: ['HS256'] });
    return typeof payload.rid === 'string' ? payload.rid : null;
  } catch { return null; }
}

/** Per-pass secret Apple sends back as `Authorization: ApplePass <token>` */
export const appleAuthToken = (serial: string) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET!).update('apple:' + serial).digest('hex');
