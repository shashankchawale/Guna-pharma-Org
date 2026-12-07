import { NextRequest, NextResponse } from 'next/server';
import { resend, DEFAULT_FROM_EMAIL } from '@/lib/resend';

export async function GET() {
  const configured = Boolean(process.env.RESEND_API_KEY);
  return NextResponse.json({
    configured,
    fromEmail: DEFAULT_FROM_EMAIL,
    message: configured
      ? 'Resend API key is configured in environment.'
      : 'RESEND_API_KEY is not set yet in environment.',
  });
}

export async function POST(req: NextRequest) {
  try {
    const { toEmail } = await req.json().catch(() => ({}));

    if (!process.env.RESEND_API_KEY || !resend) {
      return NextResponse.json(
        {
          success: false,
          error: 'RESEND_API_KEY is missing. Please add your Resend API key to environment variables.',
        },
        { status: 400 }
      );
    }

    if (!toEmail) {
      return NextResponse.json(
        { success: false, error: 'Please provide a target email address to test.' },
        { status: 400 }
      );
    }

    const { data, error } = await resend.emails.send({
      from: DEFAULT_FROM_EMAIL,
      to: toEmail,
      subject: 'GUNA PHARMA - Resend Email Integration Test',
      html: `
        <div style="font-family: sans-serif; padding: 24px; max-width: 500px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #005ad2; margin-top: 0;">GUNA PHARMA</h2>
          <h3 style="color: #1e293b;">Resend Connection Successful!</h3>
          <p style="color: #475569; font-size: 14px; line-height: 1.5;">
            This email confirms that your Resend API integration is working properly. Your customers will receive automated order confirmations and updates from GUNA PHARMA.
          </p>
          <div style="background-color: #f1f5f9; padding: 12px; border-radius: 8px; font-size: 12px; color: #64748b;">
            Sender: ${DEFAULT_FROM_EMAIL}<br>
            Recipient: ${toEmail}<br>
            Timestamp: ${new Date().toUTCString()}
          </div>
        </div>
      `,
    });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: `Test email sent successfully to ${toEmail}`,
      id: data?.id,
    });
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown server error';
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}
