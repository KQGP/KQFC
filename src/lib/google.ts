import { SignJWT, importPKCS8 } from 'jose';
import { GoogleAuth } from 'google-auth-library';
import type { GuestWallet } from '@prisma/client';
import { fmt } from './money';

export const googleConfigured = () => !!(process.env.GOOGLE_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_WALLET_ISSUER_ID);
const sa = () => JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON!);
const issuer = () => process.env.GOOGLE_WALLET_ISSUER_ID!;
const classId = () => `${issuer()}.hotel_meal_card`;
const objectId = (w: GuestWallet) => `${issuer()}.${w.serialNumber}`;
const txt = (v: string) => ({ defaultValue: { language: 'en', value: v } });

function dynamicFields(w: GuestWallet, companyName: string) {
  return {
    header: txt(w.guestName),
    subheader: txt(companyName),
    state: w.status === 'ACTIVE' ? 'ACTIVE' : 'EXPIRED',
    textModulesData: [
      { id: 'balance', header: 'Balance', body: `SAR ${fmt(w.currentBalance)}` },
      { id: 'expiry', header: 'Expires', body: w.expiresAt.toISOString().slice(0, 16).replace('T', ' ') + ' UTC' }
    ]
  };
}

export async function googleSaveUrl(w: GuestWallet, companyName: string): Promise<string> {
  const creds = sa();
  const genericObject = {
    id: objectId(w), classId: classId(),
    cardTitle: txt(process.env.HOTEL_NAME ?? 'Hotel'),
    hexBackgroundColor: '#0f3438',
    barcode: { type: 'QR_CODE', value: w.passToken },
    ...dynamicFields(w, companyName)
  };
  const key = await importPKCS8(creds.private_key, 'RS256');
  const jwt = await new SignJWT({
    iss: creds.client_email, aud: 'google', typ: 'savetowallet', origins: [process.env.APP_URL],
    payload: { genericClasses: [{ id: classId() }], genericObjects: [genericObject] }
  }).setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).setIssuedAt().sign(key);
  return `https://pay.google.com/gp/v/save/${jwt}`;
}

/** Live balance refresh. 404 just means the guest has not saved the pass yet. */
export async function googlePatch(w: GuestWallet, companyName: string) {
  const auth = new GoogleAuth({ credentials: sa(), scopes: ['https://www.googleapis.com/auth/wallet_object.issuer'] });
  const client = await auth.getClient();
  try {
    await client.request({
      url: `https://walletobjects.googleapis.com/walletobjects/v1/genericObject/${encodeURIComponent(objectId(w))}`,
      method: 'PATCH', data: dynamicFields(w, companyName)
    });
  } catch (e: any) { if (e?.response?.status !== 404) throw e; }
}
