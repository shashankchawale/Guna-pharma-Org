import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// In-memory persistent cache for leads in case Supabase is initializing or RLS table is pending
interface DiscountLead {
  id: string;
  full_name: string;
  phone: string;
  email?: string;
  discount_code: string;
  discount_percent: number;
  status: string;
  created_at: string;
}

const memoryLeads: DiscountLead[] = [];

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://xtnazvpjlsupnyyovnes.supabase.co';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_Pi_q-MeEtDkT5-03RE_9fQ_f461abXL';
  return createClient(url, serviceKey, {
    auth: { persistSession: false },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const fullName = String(body.fullName || body.full_name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim();
    const discountCode = String(body.discountCode || 'SAVE10').trim().toUpperCase();
    const discountPercent = 10;

    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Please enter your full name.' },
        { status: 400 }
      );
    }

    // Basic phone validation (at least 6 digits)
    const digitsOnly = phone.replace(/\D/g, '');
    if (!phone || digitsOnly.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid phone or WhatsApp number.' },
        { status: 400 }
      );
    }

    const leadRecord: DiscountLead = {
      id: `lead_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      full_name: fullName,
      phone,
      email: email || undefined,
      discount_code: discountCode,
      discount_percent: discountPercent,
      status: 'claimed',
      created_at: new Date().toISOString(),
    };

    // Store in memory first
    memoryLeads.unshift(leadRecord);
    if (memoryLeads.length > 500) memoryLeads.pop();

    // Persist to Supabase
    let savedToSupabase = false;
    let supabaseError: string | null = null;

    try {
      const supabase = getSupabaseClient();

      // 1. Try to insert into discount_leads table
      const { error: leadsErr } = await supabase.from('discount_leads').insert({
        full_name: fullName,
        phone,
        email: email || null,
        discount_code: discountCode,
        discount_percent: discountPercent,
        status: 'claimed',
        notes: 'Submitted via 10% Discount Pop-up',
      });

      if (!leadsErr) {
        savedToSupabase = true;
      } else {
        supabaseError = leadsErr.message;
        console.warn('Note: discount_leads table insert:', leadsErr.message);

        // 2. Fallback to enquiries table if discount_leads table is not yet created
        const { error: enquiryErr } = await supabase.from('enquiries').insert({
          full_name: fullName,
          email: email || `${digitsOnly}@customer.gunapharma.com`,
          country: 'India',
          enquiry_type: '10% Discount Claim',
          message: `10% Discount claimed by customer. Phone/WhatsApp: ${phone}. Coupon Code: ${discountCode}`,
          status: 'claimed',
        });

        if (!enquiryErr) {
          savedToSupabase = true;
        } else {
          console.warn('Note: enquiries fallback insert:', enquiryErr.message);
        }
      }
    } catch (dbErr: unknown) {
      const msg = dbErr instanceof Error ? dbErr.message : 'Database error';
      console.warn('Supabase discount lead save note:', msg);
    }

    return NextResponse.json({
      success: true,
      message: '10% discount claimed successfully!',
      code: discountCode,
      discountPercent,
      savedToSupabase,
      lead: leadRecord,
      note: supabaseError ? 'Saved in local leads cache' : undefined,
    });
  } catch (error: unknown) {
    const err = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, error: err }, { status: 500 });
  }
}

export async function GET() {
  try {
    let leads: DiscountLead[] = [];

    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('discount_leads')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (!error && Array.isArray(data) && data.length > 0) {
        leads = data.map((d: any) => ({
          id: d.id,
          full_name: d.full_name,
          phone: d.phone,
          email: d.email || undefined,
          discount_code: d.discount_code || 'SAVE10',
          discount_percent: d.discount_percent || 10,
          status: d.status || 'claimed',
          created_at: d.created_at || new Date().toISOString(),
        }));
      }
    } catch (e) {
      console.warn('Could not fetch from Supabase discount_leads:', e);
    }

    // Merge memory leads avoiding duplicates
    const existingIds = new Set(leads.map((l) => l.id));
    const existingPhones = new Set(leads.map((l) => l.phone));

    for (const mem of memoryLeads) {
      if (!existingIds.has(mem.id) && !existingPhones.has(mem.phone)) {
        leads.push(mem);
      }
    }

    leads.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    return NextResponse.json({
      success: true,
      count: leads.length,
      leads,
    });
  } catch (error: unknown) {
    const err = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, error: err }, { status: 500 });
  }
}
