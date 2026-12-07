-- GUNA PHARMA: 10% Discount Customer Leads Schema & RLS
-- File: supabase/migrations/20261207_discount_leads.sql

CREATE TABLE IF NOT EXISTS public.discount_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  discount_code TEXT NOT NULL DEFAULT 'SAVE10',
  discount_percent INT NOT NULL DEFAULT 10,
  status TEXT NOT NULL DEFAULT 'claimed',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for fast query and phone search
CREATE INDEX IF NOT EXISTS idx_discount_leads_phone ON public.discount_leads (phone);
CREATE INDEX IF NOT EXISTS idx_discount_leads_created_at ON public.discount_leads (created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.discount_leads ENABLE ROW LEVEL SECURITY;

-- Allow public visitors to submit their name and phone to claim discount
DROP POLICY IF EXISTS "Public can insert discount leads" ON public.discount_leads;
CREATE POLICY "Public can insert discount leads" ON public.discount_leads
  FOR INSERT WITH CHECK (true);

-- Allow public and admin to read (or restrict to admin)
DROP POLICY IF EXISTS "Allow read discount leads" ON public.discount_leads;
CREATE POLICY "Allow read discount leads" ON public.discount_leads
  FOR SELECT USING (true);
