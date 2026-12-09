import { NextRequest, NextResponse } from 'next/server';
import { getOrFetchServerProduct } from '@/lib/server-catalog';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; idx: string }> }
) {
  try {
    const { id, idx } = await context.params;
    const decodedId = decodeURIComponent(id);
    const index = Math.max(0, Number.parseInt(idx, 10) || 0);
    const hasVersion = new URL(req.url).searchParams.has('v');

    const product = await getOrFetchServerProduct(decodedId);
    if (!product) {
      return new NextResponse('Product not found', { status: 404 });
    }

    const candidates =
      Array.isArray(product.images) && product.images.length > 0
        ? product.images
        : [product.thumbnail_url || product.image_url].filter(Boolean);

    const target = candidates[index] || candidates[0];
    if (!target) {
      return new NextResponse('Image not found', { status: 404 });
    }

    const cacheHeader = hasVersion
      ? 'public, max-age=31536000, s-maxage=31536000, immutable'
      : 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';

    if (target.startsWith('data:')) {
      const match = target.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return new NextResponse('Invalid image data', { status: 400 });
      }
      const mimeType = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Cache-Control': cacheHeader,
          'CDN-Cache-Control': cacheHeader,
        },
      });
    }

    if (target.startsWith('http://') || target.startsWith('https://')) {
      return NextResponse.redirect(target, 307);
    }

    return new NextResponse('Unsupported image format', { status: 404 });
  } catch {
    return new NextResponse('Failed to load image', { status: 500 });
  }
}
