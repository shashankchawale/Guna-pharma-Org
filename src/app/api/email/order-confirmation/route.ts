import { NextRequest, NextResponse } from 'next/server';
import { sendOrderConfirmationEmail, OrderEmailData } from '@/lib/resend';

export async function POST(req: NextRequest) {
  try {
    const body: OrderEmailData = await req.json();

    if (!body || !body.customerEmail || !body.orderNumber) {
      return NextResponse.json(
        { success: false, error: 'Missing required order email fields (customerEmail, orderNumber).' },
        { status: 400 }
      );
    }

    const result = await sendOrderConfirmationEmail(body);

    if (!result.success) {
      // Even if Resend key isn't configured yet, we don't break the customer's checkout flow
      return NextResponse.json(
        {
          success: false,
          error: result.error,
          note: 'Order registered, but email service skipped (check RESEND_API_KEY)',
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Order confirmation email sent successfully via Resend',
      id: result.id,
    });
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown server error';
    console.error('Email API route error:', errorMsg);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
