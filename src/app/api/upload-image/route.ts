import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/lib/supabase-catalog';

const BUCKET_NAME = 'product-images';

async function ensureBucket(supabase: ReturnType<typeof getSupabaseClient>) {
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const exists = buckets?.some((b) => b.name === BUCKET_NAME || b.id === BUCKET_NAME);
    if (!exists) {
      await supabase.storage.createBucket(BUCKET_NAME, { public: true });
    }
  } catch {
    // Bucket creation may require service role key; proceed to upload attempt
  }
}

export async function POST(req: NextRequest) {
  try {
    const contentTypeHeader = req.headers.get('content-type') || '';
    let buffer: Buffer;
    let mimeType = 'image/jpeg';
    let fileName = `product-${Date.now()}.jpg`;

    if (contentTypeHeader.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      if (!file) {
        return NextResponse.json({ success: false, error: 'No file provided' }, { status: 400 });
      }
      const arrayBuffer = await file.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
      mimeType = file.type || 'image/jpeg';
      fileName = file.name || fileName;
    } else {
      const body = await req.json().catch(() => ({}));
      const dataUrl = String(body.dataUrl || '');
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return NextResponse.json({ success: false, error: 'Invalid image payload' }, { status: 400 });
      }
      mimeType = match[1];
      buffer = Buffer.from(match[2], 'base64');
      if (body.fileName) {
        fileName = String(body.fileName);
      }
    }

    const ext = mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg';
    const cleanBase = fileName.replace(/\.[^/.]+$/, '').replace(/[^a-z0-9-_]/gi, '-').slice(0, 40) || 'medicine';
    const objectPath = `products/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${cleanBase}.${ext}`;

    const supabase = getSupabaseClient();
    await ensureBucket(supabase);

    const { error: uploadErr } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(objectPath, buffer, {
        contentType: mimeType,
        upsert: true,
        cacheControl: '31536000',
      });

    if (uploadErr) {
      return NextResponse.json(
        { success: false, error: uploadErr.message },
        { status: 400 }
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(objectPath);

    return NextResponse.json({
      success: true,
      url: publicUrlData.publicUrl,
      path: objectPath,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Image upload failed';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
