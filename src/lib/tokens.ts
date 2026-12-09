import { SignJWT, jwtVerify } from 'jose';

const key = () => new TextEncoder().encode(process.env.JWT_SECRET!);

export const signPassToken = (serial: string) =>
  new SignJWT({ sn: serial }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().sign(key());

export async function verifyPassToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ['HS256'] });
    return typeof payload.sn === 'string' ? payload.sn : null;
  } catch { return null; }
}

export const signCashierSession = (restaurantId: string) =>
  new SignJWT({ rid: restaurantId }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('12h').sign(key());

export async function cashierFromCookie(cookie?: string): Promise<string | null> {
  if (!cookie) return null;
  try {
    const { payload } = await jwtVerify(cookie, key(), { algorithms: ['HS256'] });
    return typeof payload.rid === 'string' ? payload.rid : null;
  } catch { return null; }
}

export const signAdminSession = () =>
  new SignJWT({ role: 'admin' }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('12h').sign(key());

export async function adminFromCookie(cookie?: string): Promise<boolean> {
  if (!cookie) return false;
  try {
    const { payload } = await jwtVerify(cookie, key(), { algorithms: ['HS256'] });
    return payload.role === 'admin';
  } catch { return false; }
}
