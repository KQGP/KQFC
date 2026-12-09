import { PKPass } from 'passkit-generator';
import forge from 'node-forge';
import path from 'path';
import http2 from 'http2';
import type { GuestWallet } from '@prisma/client';
import { appleAuthToken } from './tokens';
import { fmt } from './money';

export const appleConfigured = () =>
  !!(process.env.APPLE_P12_CERT_BASE64 && process.env.APPLE_WWDR_PEM_BASE64 && process.env.APPLE_PASS_TYPE_ID && process.env.APPLE_TEAM_ID);

let cached: { cert: string; key: string; wwdr: string } | null = null;
function certs() {
  if (cached) return cached;
  const der = forge.util.decode64(process.env.APPLE_P12_CERT_BASE64!);
  const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(der), process.env.APPLE_P12_PASSWORD ?? '');
  const keyBag = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag]?.[0];
  const certBag = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag]?.[0];
  if (!keyBag?.key || !certBag?.cert) throw new Error('Could not read key/cert from APPLE_P12_CERT_BASE64');
  cached = {
    key: forge.pki.privateKeyToPem(keyBag.key),
    cert: forge.pki.certificateToPem(certBag.cert),
    wwdr: Buffer.from(process.env.APPLE_WWDR_PEM_BASE64!, 'base64').toString('utf8')
  };
  return cached;
}

export async function buildPkpass(w: GuestWallet, companyName: string): Promise<Buffer> {
  const c = certs();
  const pass = await PKPass.from(
    {
      model: path.join(process.cwd(), 'passmodel/hotel.pass'),
      certificates: { wwdr: c.wwdr, signerCert: c.cert, signerKey: c.key }
    },
    {
      serialNumber: w.serialNumber,
      passTypeIdentifier: process.env.APPLE_PASS_TYPE_ID!,
      teamIdentifier: process.env.APPLE_TEAM_ID!,
      organizationName: process.env.HOTEL_NAME ?? 'Hotel',
      description: 'Hotel meal card',
      logoText: process.env.HOTEL_NAME ?? 'Hotel',
      webServiceURL: `${process.env.APP_URL}/api/wallet/apns-webhook`,
      authenticationToken: appleAuthToken(w.serialNumber)
    }
  );
  pass.type = 'generic';
  pass.setExpirationDate(w.expiresAt);
  pass.setBarcodes({ message: w.passToken, format: 'PKBarcodeFormatQR', messageEncoding: 'iso-8859-1' });
  pass.primaryFields.push({ key: 'balance', label: 'BALANCE', value: Number(fmt(w.currentBalance)), currencyCode: 'SAR', changeMessage: 'Meal balance is now %@' });
  pass.secondaryFields.push({ key: 'guest', label: 'GUEST', value: w.guestName }, { key: 'company', label: 'COMPANY', value: companyName });
  pass.auxiliaryFields.push({ key: 'expires', label: 'EXPIRES', value: w.expiresAt.toISOString(), dateStyle: 'PKDateStyleMedium', timeStyle: 'PKDateStyleShort' });
  return pass.getAsBuffer();
}

/** Empty APNs push -> device calls our web service and re-downloads the pass. */
export function sendApnsPush(pushToken: string): Promise<void> {
  const c = certs();
  return new Promise((resolve, reject) => {
    const client = http2.connect('https://api.push.apple.com', { key: c.key, cert: c.cert });
    client.on('error', reject);
    const req = client.request({ ':method': 'POST', ':path': `/3/device/${pushToken}`, 'apns-topic': process.env.APPLE_PASS_TYPE_ID! });
    let status = 0;
    req.on('response', (h) => { status = Number(h[':status']); });
    req.on('end', () => { client.close(); status === 200 ? resolve() : reject(new Error('APNs status ' + status)); });
    req.on('error', (e) => { client.close(); reject(e); });
    req.end('{}');
  });
}
