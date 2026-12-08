import { Resend } from 'resend';
import { brandConfig } from '@/lib/config';

function escapeHtml(str: string | undefined | null): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Initialize Resend with API key from environment variable
const apiKey = process.env.RESEND_API_KEY;
export const resend = apiKey ? new Resend(apiKey) : null;

export const DEFAULT_FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL || 'GUNA PHARMA <onboarding@resend.dev>';

export interface OrderEmailData {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  items: Array<{
    name: string;
    quantity: number;
    price: number;
  }>;
  subtotal: number;
  shipping: number;
  total: number;
  currencySymbol?: string;
  shippingAddress: {
    address1: string;
    address2?: string;
    city: string;
    state?: string;
    postalCode?: string;
    country: string;
  };
  paymentMethod: string;
  trackingNumber?: string;
}

export function generateOrderConfirmationHtml(data: OrderEmailData): string {
  const currency = escapeHtml(data.currencySymbol || brandConfig.currencySymbol || '$');
  const itemsRows = data.items
    .map(
      (item) => `
      <tr>
        <td style="padding: 12px; border-bottom: 1px solid #E2E8F0; font-size: 14px; color: #1E293B;">
          <strong>${escapeHtml(item.name)}</strong>
        </td>
        <td style="padding: 12px; border-bottom: 1px solid #E2E8F0; font-size: 14px; color: #64748B; text-align: center;">
          ${item.quantity}
        </td>
        <td style="padding: 12px; border-bottom: 1px solid #E2E8F0; font-size: 14px; color: #1E293B; text-align: right; font-weight: 600;">
          ${currency}${(item.price * item.quantity).toFixed(2)}
        </td>
      </tr>
    `
    )
    .join('');

  const safeOrderNumber = escapeHtml(data.orderNumber);
  const safeCustomerName = escapeHtml(data.customerName || 'Customer');
  const safeCustomerEmail = escapeHtml(data.customerEmail);
  const safeAddr1 = escapeHtml(data.shippingAddress.address1);
  const safeAddr2 = escapeHtml(data.shippingAddress.address2);
  const safeCity = escapeHtml(data.shippingAddress.city);
  const safeState = escapeHtml(data.shippingAddress.state);
  const safePostalCode = escapeHtml(data.shippingAddress.postalCode);
  const safeCountry = escapeHtml(data.shippingAddress.country);
  const safePaymentMethod = escapeHtml(data.paymentMethod.toUpperCase());

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order Confirmation #${safeOrderNumber} - GUNA PHARMA</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; margin: 0; padding: 24px 12px; color: #0F172A;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; border: 1px solid #E2E8F0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
    
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #005AD2 0%, #003C8F 100%); padding: 32px 24px; text-align: center; color: #FFFFFF;">
      <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: 0.5px;">GUNA PHARMA</h1>
      <p style="margin: 6px 0 0; font-size: 13px; color: #BFDBFE; font-weight: 500;">GLOBAL HEALTHCARE & PHARMACEUTICAL EXPORT</p>
      <div style="margin-top: 18px; display: inline-block; background-color: rgba(255, 255, 255, 0.18); border: 1px solid rgba(255, 255, 255, 0.3); border-radius: 9999px; padding: 6px 18px; font-size: 12px; font-weight: 700; letter-spacing: 0.5px;">
        ORDER CONFIRMED: #${safeOrderNumber}
      </div>
    </div>

    <!-- Body -->
    <div style="padding: 28px 24px;">
      <h2 style="font-size: 18px; font-weight: 700; color: #0F172A; margin: 0 0 8px;">Hello ${safeCustomerName},</h2>
      <p style="font-size: 14px; line-height: 1.6; color: #475569; margin: 0 0 24px;">
        Thank you for ordering with GUNA PHARMA. We have successfully received your order. Our dispensing pharmacy team is reviewing the prescription and preparing your package for worldwide express dispatch.
      </p>

      <!-- Order Summary Card -->
      <div style="background-color: #F8FAFC; border-radius: 12px; border: 1px solid #E2E8F0; padding: 18px; margin-bottom: 24px;">
        <h3 style="margin: 0 0 14px; font-size: 15px; font-weight: 700; color: #0F172A; text-transform: uppercase; letter-spacing: 0.5px;">Order Summary</h3>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px;">
          <thead>
            <tr style="border-bottom: 2px solid #CBD5E1;">
              <th style="padding: 8px 12px; font-size: 12px; text-align: left; color: #64748B; font-weight: 600;">ITEM</th>
              <th style="padding: 8px 12px; font-size: 12px; text-align: center; color: #64748B; font-weight: 600;">QTY</th>
              <th style="padding: 8px 12px; font-size: 12px; text-align: right; color: #64748B; font-weight: 600;">PRICE</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows}
          </tbody>
        </table>

        <!-- Totals -->
        <div style="border-top: 1px solid #CBD5E1; padding-top: 12px;">
          <div style="display: flex; justify-content: space-between; font-size: 13px; color: #64748B; margin-bottom: 6px;">
            <span>Subtotal:</span>
            <span>${currency}${data.subtotal.toFixed(2)}</span>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 13px; color: #64748B; margin-bottom: 6px;">
            <span>Shipping:</span>
            <span>${data.shipping === 0 ? 'FREE' : `${currency}${data.shipping.toFixed(2)}`}</span>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 16px; font-weight: 800; color: #005AD2; margin-top: 8px; border-top: 2px solid #E2E8F0; padding-top: 8px;">
            <span>Grand Total:</span>
            <span>${currency}${data.total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <!-- Shipping Information -->
      <div style="background-color: #F8FAFC; border-radius: 12px; border: 1px solid #E2E8F0; padding: 18px; margin-bottom: 24px;">
        <h3 style="margin: 0 0 10px; font-size: 14px; font-weight: 700; color: #0F172A; text-transform: uppercase;">Shipping Address</h3>
        <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #475569;">
          ${safeCustomerName}<br>
          ${safeAddr1}${safeAddr2 ? `, ${safeAddr2}` : ''}<br>
          ${safeCity}${safeState ? `, ${safeState}` : ''} ${safePostalCode}<br>
          ${safeCountry}
        </p>
        <p style="margin: 10px 0 0; font-size: 12px; color: #64748B;">
          <strong>Payment Method:</strong> ${safePaymentMethod} | <strong>Carrier:</strong> Express Air Worldwide
        </p>
      </div>

      <!-- Support CTA -->
      <div style="text-align: center; padding: 16px; background-color: #EFF6FF; border-radius: 12px; border: 1px solid #BFDBFE;">
        <p style="margin: 0 0 10px; font-size: 13px; font-weight: 600; color: #1E40AF;">Have a question about your order or prescription?</p>
        <a href="https://wa.me/${brandConfig.contact.whatsapp}" style="display: inline-block; background-color: #25D366; color: #FFFFFF; font-size: 13px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 9999px;">
          Chat on WhatsApp Support
        </a>
      </div>

    </div>

    <!-- Footer -->
    <div style="background-color: #F1F5F9; padding: 20px 24px; text-align: center; font-size: 11px; color: #64748B; border-top: 1px solid #E2E8F0;">
      <p style="margin: 0 0 4px;">GUNA PHARMA &bull; Certified Global Pharmaceutical Exporter</p>
      <p style="margin: 0;">This email was sent to ${safeCustomerEmail} regarding your order #${safeOrderNumber}.</p>
    </div>

  </div>
</body>
</html>
  `;
}

export async function sendOrderConfirmationEmail(data: OrderEmailData): Promise<{
  success: boolean;
  id?: string;
  error?: string;
}> {
  if (!process.env.RESEND_API_KEY || !resend) {
    console.warn('Resend: RESEND_API_KEY is not configured. Email sending skipped.');
    return {
      success: false,
      error: 'RESEND_API_KEY environment variable is not configured.',
    };
  }

  if (!data.customerEmail) {
    return {
      success: false,
      error: 'Recipient email is missing.',
    };
  }

  try {
    const html = generateOrderConfirmationHtml(data);
    const result = await resend.emails.send({
      from: DEFAULT_FROM_EMAIL,
      to: data.customerEmail,
      subject: `Order Confirmation #${data.orderNumber} - GUNA PHARMA`,
      html,
    });

    if (result.error) {
      console.error('Resend error:', result.error);
      return {
        success: false,
        error: result.error.message,
      };
    }

    return {
      success: true,
      id: result.data?.id,
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error sending email';
    console.error('Failed to send email via Resend:', errorMessage);
    return {
      success: false,
      error: errorMessage,
    };
  }
}
