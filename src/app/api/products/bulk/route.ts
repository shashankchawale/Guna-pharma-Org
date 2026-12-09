import { NextRequest, NextResponse } from 'next/server';
import {
  normalizeProduct,
  loadDatabaseCatalog,
  saveDatabaseCatalog,
  invalidateLiveProductsCache,
} from '@/lib/server-catalog';
import { syncAllProductsToSupabase } from '@/lib/supabase-catalog';
import type { Product } from '@/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawItems = Array.isArray(body.products) ? body.products : [];

    if (rawItems.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No products provided for bulk import.' },
        { status: 400 }
      );
    }

    const existingDb = loadDatabaseCatalog();
    const seenSlugs = new Set<string>(existingDb.map((p) => (p.slug || '').toLowerCase()));
    const now = Date.now();

    const normalizedProducts: Product[] = [];
    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      if (!item || !item.name || !String(item.name).trim()) continue;

      const name = String(item.name).trim();
      const baseSlug =
        String(item.slug || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') ||
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') ||
        `prod-${now}-${i}`;

      let uniqueSlug = baseSlug;
      if (seenSlugs.has(uniqueSlug)) {
        uniqueSlug = `${baseSlug}-${i + 1}-${String(now).slice(-4)}`;
      }
      seenSlugs.add(uniqueSlug);

      const id = item.id ? String(item.id).trim() : `prod-${now}-${i}`;
      const normalized = normalizeProduct({
        ...item,
        id,
        name,
        slug: uniqueSlug,
        sku: item.sku || `GP-${now.toString().slice(-4)}${String(i + 1).padStart(3, '0')}`,
      });
      normalizedProducts.push(normalized);
    }

    if (normalizedProducts.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No valid product rows found (each row needs at least a name).' },
        { status: 400 }
      );
    }

    // Merge into local database cache
    const dbMap = new Map<string, Product>();
    for (const p of existingDb) {
      if (p?.id) dbMap.set(p.id, p);
    }
    for (const p of normalizedProducts) {
      dbMap.set(p.id, p);
    }
    saveDatabaseCatalog(Array.from(dbMap.values()));
    invalidateLiveProductsCache();

    // Sync in chunks to Supabase
    const supabaseRes = await syncAllProductsToSupabase(normalizedProducts);

    return NextResponse.json({
      success: true,
      importedCount: normalizedProducts.length,
      supabaseSynced: supabaseRes.success,
      supabaseSyncedCount: supabaseRes.syncedCount,
      supabaseError: supabaseRes.error,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Bulk import failed';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
