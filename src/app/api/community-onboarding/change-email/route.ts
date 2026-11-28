import { NextRequest, NextResponse } from 'next/server';
import { API_BASE, SURFACE_HEADERS } from '@/lib/constants';
import { readUpstreamError } from '@/lib/upstream';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const res = await fetch(`${API_BASE}/community-onboarding/change-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...SURFACE_HEADERS },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const failure = readUpstreamError(res.status, json, 'Could not change the email address.');
    return NextResponse.json({ message: failure.message }, { status: res.status });
  }
  return NextResponse.json(json?.data ?? json);
}
