import { NextRequest, NextResponse } from 'next/server';

const AUTHORIZED_ADMIN_EMAILS = [
  'gunapharma4@gmail.com',
  'shashank@gunapharma.com',
  'shashankchawale@gmail.com',
];

export async function GET(req: NextRequest) {
  const sessionCookie = req.cookies.get('guna_admin_session')?.value;
  const authorizedCookie = req.cookies.get('guna_admin_authorized')?.value;
  const authorized = sessionCookie === 'gunapharma4' || authorizedCookie === 'true';
  return NextResponse.json({ authorized });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '').trim();

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Administrator email and password are required.' },
        { status: 400 }
      );
    }

    const expectedPassword = process.env.ADMIN_PASSWORD || 'pharma@132';
    const isEmailAllowed = AUTHORIZED_ADMIN_EMAILS.includes(email);
    const isPasswordValid = password === expectedPassword;

    if (!isEmailAllowed || !isPasswordValid) {
      return NextResponse.json(
        { success: false, error: 'Access Denied: Invalid administrator email or password.' },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      success: true,
      user: {
        id: 'admin-gunapharma-verified',
        email,
        full_name: 'GUNA PHARMA Admin',
        role: 'admin',
      },
    });

    const cookieOptions = {
      path: '/',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      sameSite: 'lax' as const,
      secure: process.env.NODE_ENV === 'production',
    };

    response.cookies.set('guna_admin_session', 'gunapharma4', cookieOptions);
    response.cookies.set('guna_admin_authorized', 'true', cookieOptions);

    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Authentication request failed.' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set('guna_admin_session', '', { path: '/', maxAge: 0 });
  response.cookies.set('guna_admin_authorized', '', { path: '/', maxAge: 0 });
  return response;
}
