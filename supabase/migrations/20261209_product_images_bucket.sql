-- GUNA PHARMA: Public Storage Bucket for Product Images (573+ scalable catalog)
-- Run in Supabase SQL Editor if using anon key without SUPABASE_SERVICE_ROLE_KEY

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Public read product images') THEN
    CREATE POLICY "Public read product images" ON storage.objects
      FOR SELECT USING (bucket_id = 'product-images');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Allow upload product images') THEN
    CREATE POLICY "Allow upload product images" ON storage.objects
      FOR INSERT WITH CHECK (bucket_id = 'product-images');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Allow update product images') THEN
    CREATE POLICY "Allow update product images" ON storage.objects
      FOR UPDATE USING (bucket_id = 'product-images');
  END IF;
END $$;
