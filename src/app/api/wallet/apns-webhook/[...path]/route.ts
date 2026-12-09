// Apple PassKit Web Service. Apple calls <webServiceURL>/v1/...; webServiceURL = APP_URL/api/wallet/apns-webhook
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { appleAuthToken } from '@/lib/tokens';
import { buildPkpass } from '@/lib/apple';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: { path: string[] } };
const authed = (req: Request, serial: string) => req.headers.get('authorization') === `ApplePass ${appleAuthToken(serial)}`;

// Register device: POST v1/devices/{dev}/registrations/{passType}/{serial}
export async function POST(req: Request, { params }: Ctx) {
  const p = params.path;
  if (p[0] === 'v1' && p[1] === 'log') { console.log('apple wallet log', await req.text()); return new NextResponse(null, { status: 200 }); }
  if (p[0] === 'v1' && p[1] === 'devices' && p[3] === 'registrations' && p[5]) {
    if (!authed(req, p[5])) return new NextResponse(null, { status: 401 });
    const { pushToken } = await req.json();
    const w = await prisma.guestWallet.findUnique({ where: { serialNumber: p[5] } });
    if (!w) return new NextResponse(null, { status: 404 });
    await prisma.guestWallet.update({ where: { id: w.id }, data: { pushToken, deviceId: p[2] } });
    return new NextResponse(null, { status: w.pushToken ? 200 : 201 });
  }
  return new NextResponse(null, { status: 404 });
}

// Unregister: DELETE v1/devices/{dev}/registrations/{passType}/{serial}
export async function DELETE(req: Request, { params }: Ctx) {
  const p = params.path;
  if (p[0] === 'v1' && p[1] === 'devices' && p[3] === 'registrations' && p[5]) {
    if (!authed(req, p[5])) return new NextResponse(null, { status: 401 });
    await prisma.guestWallet.updateMany({ where: { serialNumber: p[5], deviceId: p[2] }, data: { pushToken: null, deviceId: null } });
    return new NextResponse(null, { status: 200 });
  }
  return new NextResponse(null, { status: 404 });
}

export async function GET(req: Request, { params }: Ctx) {
  const p = params.path;
  // Serials changed since: GET v1/devices/{dev}/registrations/{passType}?passesUpdatedSince=
  if (p[0] === 'v1' && p[1] === 'devices' && p[3] === 'registrations' && !p[5]) {
    const since = new URL(req.url).searchParams.get('passesUpdatedSince');
    const rows = await prisma.guestWallet.findMany({ where: { deviceId: p[2], ...(since ? { updatedAt: { gt: new Date(Number(since)) } } : {}) } });
    if (!rows.length) return new NextResponse(null, { status: 204 });
    const last = Math.max(...rows.map((r) => r.updatedAt.getTime()));
    return NextResponse.json({ serialNumbers: rows.map((r) => r.serialNumber), lastUpdated: String(last) });
  }
  // Latest pass: GET v1/passes/{passType}/{serial}
  if (p[0] === 'v1' && p[1] === 'passes' && p[3]) {
    if (!authed(req, p[3])) return new NextResponse(null, { status: 401 });
    const w = await prisma.guestWallet.findUnique({ where: { serialNumber: p[3] }, include: { company: true } });
    if (!w) return new NextResponse(null, { status: 404 });
    const ims = req.headers.get('if-modified-since');
    if (ims && new Date(ims).getTime() >= Math.floor(w.updatedAt.getTime() / 1000) * 1000) return new NextResponse(null, { status: 304 });
    return new NextResponse(new Uint8Array(await buildPkpass(w, w.company.name)), { headers: { 'Content-Type': 'application/vnd.apple.pkpass', 'Last-Modified': w.updatedAt.toUTCString() } });
  }
  return new NextResponse(null, { status: 404 });
}
