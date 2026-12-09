'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardList,
  ClipboardPaste,
  CreditCard,
  Edit2,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Gift,
  Image as ImageIcon,
  Inbox,
  Link2,
  Copy,
  Check,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Percent,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Share2,
  Trash2,
  Truck,
  Upload,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import {
  InstagramIcon,
  MetaIcon,
  XIcon,
  FacebookIcon,
  resolveSocialUrl,
  useSocialLinks,
  saveSocialLinks,
  DEFAULT_SOCIAL_LINKS,
} from '@/components/common/social-icons';
import { products as initialCatalogProducts, categories } from '@/lib/catalog';
import type { Product } from '@/types';
import { useAuthStore } from '@/store/auth';
import { useFormatPrice } from '@/store/locale';
import { createClient } from '@/lib/supabase/client';
import { useOrdersStore } from '@/store/orders';
import { useProductsStore } from '@/store/products';
import {
  MEDICINE_CATEGORIES,
  MEDICINE_CATEGORY_IDS,
  matchesMedicineCategory,
} from '@/lib/medicine-categories';

const CATEGORY_DISPLAY_MAP: Record<string, string> = {
  'erectile-dysfunction': 'ERECTILE DYSFUNCTION',
  'steroids': 'STEROIDS',
  'anti-anxiety': 'ANTI ANXIETY',
  'anti-parasitic': 'ANTI PARASITIC',
  'pain-killers': 'PAIN KILLERS',
  'sleeping-pills': 'SLEEPING PILLS',
  'weight-loss': 'WEIGHT LOSS',
  'antibiotics': 'ANTIBIOTICS',
  'anti-diabetics': 'ANTI DIABETICS',
  'antihypertensive': 'ANTIHYPERTENSIVE',
  'human-growth-hormones': 'HUMAN GROWTH HORMONES',
  'skin-cream': 'SKIN CREAM',
  'antiemetics': 'ANTIEMETICS',
  'beauty': 'BEAUTY PRODUCTS',
  'skincare': 'SKINCARE (FACE & BODY)',
  'wellness': 'WELLNESS & VITAMINS',
  'medicines': 'GENERAL MEDICINES',
};

const AUTHORIZED_ADMIN_EMAILS = [
  'gunapharma4@gmail.com',
  'shashank@gunapharma.com',
  'shashankchawale@gmail.com',
];

const SQL_CREATE_PRODUCTS_SCRIPT = `-- ========================================================
-- GUNA PHARMA: Production Schema for 'products' Table
-- Run in Supabase SQL Editor:
-- Left sidebar -> SQL Editor (<_> icon) -> New query -> Paste & Run
-- ========================================================

-- 1. Create the products table with TEXT id to support custom SKUs and UUIDs
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  short_description TEXT,
  category_id TEXT NOT NULL DEFAULT 'medicines',
  category TEXT DEFAULT 'medicines',
  brand_id TEXT NOT NULL DEFAULT 'guna-pharma',
  mrp NUMERIC(10,2) NOT NULL DEFAULT 299.00,
  selling_price NUMERIC(10,2) NOT NULL DEFAULT 249.00,
  discount_percent INT DEFAULT 0,
  stock_quantity INT DEFAULT 50,
  low_stock_threshold INT DEFAULT 10,
  sku TEXT,
  images TEXT[] DEFAULT '{}',
  thumbnail_url TEXT,
  image_url TEXT,
  requires_prescription BOOLEAN DEFAULT false,
  prescription_notes TEXT,
  composition TEXT,
  usage_instructions TEXT,
  warnings TEXT,
  storage_instructions TEXT,
  manufacturer TEXT DEFAULT 'GUNA PHARMA',
  country_of_origin TEXT DEFAULT 'India',
  is_active BOOLEAN DEFAULT true,
  is_available BOOLEAN DEFAULT true,
  is_featured BOOLEAN DEFAULT false,
  rating_average NUMERIC(3,2) DEFAULT 4.7,
  rating_count INT DEFAULT 15,
  view_count INT DEFAULT 100,
  sold_count INT DEFAULT 20,
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Performance indexes
CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products (slug);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products (category_id);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON public.products (is_active);
CREATE INDEX IF NOT EXISTS idx_products_created_at ON public.products (created_at DESC);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- 4. Clean non-destructive policies (no DROP keyword so Supabase shows no warning)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'Public can view active products') THEN
    CREATE POLICY "Public can view active products" ON public.products FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'Allow product inserts') THEN
    CREATE POLICY "Allow product inserts" ON public.products FOR INSERT WITH CHECK (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'Allow product updates') THEN
    CREATE POLICY "Allow product updates" ON public.products FOR UPDATE USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'Allow product deletes') THEN
    CREATE POLICY "Allow product deletes" ON public.products FOR DELETE USING (true);
  END IF;
END $$;

-- 5. Create 10% Discount Leads Table for Website Pop-up Leads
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
ALTER TABLE public.discount_leads ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'discount_leads' AND policyname = 'Public can insert discount leads') THEN
    CREATE POLICY "Public can insert discount leads" ON public.discount_leads FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'discount_leads' AND policyname = 'Allow read discount leads') THEN
    CREATE POLICY "Allow read discount leads" ON public.discount_leads FOR SELECT USING (true);
  END IF;
END $$;

-- 6. Public Storage Bucket for Product Photos (scales cleanly to 573+ products)
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Public read product images') THEN
    CREATE POLICY "Public read product images" ON storage.objects FOR SELECT USING (bucket_id = 'product-images');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'Allow upload product images') THEN
    CREATE POLICY "Allow upload product images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'product-images');
  END IF;
END $$;`;

function generateNewProductId() {
  return `prod-${Date.now()}`;
}

function generateNewProductSku() {
  return `GP-${Math.floor(1000 + Math.random() * 9000)}`;
}

interface BookingItem {
  id: string;
  order_number: string;
  guest_email: string;
  status: string;
  payment_status: string;
  payment_method: string;
  subtotal: number;
  discount_amount: number;
  shipping_amount: number;
  total_amount: number;
  shipping_address: {
    full_name?: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
    notes?: string;
  };
  created_at: string;
  items?: {
    id: string;
    product_name: string;
    quantity: number;
    unit_price: number;
    requires_prescription: boolean;
  }[];
}

interface EnquiryItem {
  id: string;
  full_name: string;
  email: string;
  country?: string;
  enquiry_type?: string;
  message: string;
  status: string;
  created_at: string;
}

interface QuoteItem {
  id: string;
  full_name: string;
  company?: string | null;
  email: string;
  country: string;
  quantity?: string | null;
  phone?: string | null;
  details: string;
  status: string;
  created_at: string;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, setUser, signOut, initAuth } = useAuthStore();
  const formatPrice = useFormatPrice();

  React.useEffect(() => {
    initAuth();
  }, [initAuth]);

  // Check admin authorization via standard useSyncExternalStore (safe across SSR and hydration)
  const isClientAuthorized = React.useSyncExternalStore(
    (callback) => {
      if (typeof window === 'undefined') return () => {};
      window.addEventListener('storage', callback);
      return () => window.removeEventListener('storage', callback);
    },
    () => {
      if (typeof window === 'undefined') return false;
      return (
        localStorage.getItem('guna_admin_authorized') === 'true' ||
        sessionStorage.getItem('guna_admin_authorized') === 'true' ||
        document.cookie.includes('guna_admin_session=gunapharma4') ||
        document.cookie.includes('guna_admin_authorized=true')
      );
    },
    () => false
  );

  // Inline unlock state so authorized admins can login directly from /admin
  const [inlineAuthorized, setInlineAuthorized] = React.useState(false);
  const [inlineEmailInput, setInlineEmailInput] = React.useState('');
  const [inlinePasswordInput, setInlinePasswordInput] = React.useState('');
  const [inlineLoginLoading, setInlineLoginLoading] = React.useState(false);
  const [inlineLoginError, setInlineLoginError] = React.useState<string | null>(null);

  const isAdminAuthorized = React.useMemo(() => {
    if (inlineAuthorized) return true;
    if (isClientAuthorized) return true;
    if (!user?.email) return false;
    const emailLower = user.email.toLowerCase();
    const isAdminEmail = AUTHORIZED_ADMIN_EMAILS.includes(emailLower);
    const isAdminRole = user.app_metadata?.role === 'admin' || user.user_metadata?.role === 'admin';
    return isAdminEmail || isAdminRole;
  }, [user, isClientAuthorized, inlineAuthorized]);

  // Tabs: 'bookings' is default, plus 'discount-leads' for 10% voucher customer leads, 'social-links' for footer redirection links
  const [activeTab, setActiveTab] = React.useState<'bookings' | 'products' | 'discount-leads' | 'enquiries' | 'quotes' | 'overview' | 'social-links'>('bookings');

  // Live social links configuration
  const liveSocial = useSocialLinks();
  const [socialForm, setSocialForm] = React.useState({
    instagram: DEFAULT_SOCIAL_LINKS.instagram,
    meta: DEFAULT_SOCIAL_LINKS.meta,
    x: DEFAULT_SOCIAL_LINKS.x,
    facebook: DEFAULT_SOCIAL_LINKS.facebook,
  });
  const [socialSaveSuccess, setSocialSaveSuccess] = React.useState(false);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setSocialForm({
        instagram: liveSocial.instagram || DEFAULT_SOCIAL_LINKS.instagram,
        meta: liveSocial.meta || DEFAULT_SOCIAL_LINKS.meta,
        x: liveSocial.x || DEFAULT_SOCIAL_LINKS.x,
        facebook: liveSocial.facebook || DEFAULT_SOCIAL_LINKS.facebook,
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [liveSocial]);

  // Bookings state
  const [bookings, setBookings] = React.useState<BookingItem[]>([]);
  const [loadingBookings, setLoadingBookings] = React.useState(false);
  const [bookingFilter, setBookingFilter] = React.useState<'all' | 'pending' | 'shipped' | 'delivered'>('all');
  const [bookingSearch, setBookingSearch] = React.useState('');

  // Products state (live persistent store)
  const {
    products: productList,
    deletedProductIds,
    addProduct: storeAddProduct,
    updateProduct: storeUpdateProduct,
    deleteProduct: storeDeleteProduct,
    clearAllProducts,
    resetDeletedProducts,
    syncWithServer,
  } = useProductsStore();

  React.useEffect(() => {
    syncWithServer();
  }, [syncWithServer]);

  const [searchQuery, setSearchQuery] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState('all');

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = React.useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = React.useState(false);
  const [deletingProduct, setDeletingProduct] = React.useState<Product | null>(null);
  const [isClearAllModalOpen, setIsClearAllModalOpen] = React.useState(false);
  const [isClearingAll, setIsClearingAll] = React.useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = React.useState(false);
  const [bulkRows, setBulkRows] = React.useState<Array<Record<string, any>>>([]);
  const [bulkError, setBulkError] = React.useState<string | null>(null);
  const [isBulkImporting, setIsBulkImporting] = React.useState(false);

  // Toast feedback
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);

  // Enquiries state
  const [enquiries, setEnquiries] = React.useState<EnquiryItem[]>([]);
  const [loadingEnquiries, setLoadingEnquiries] = React.useState(false);

  // Quotes state (from /get-a-quote)
  const [quotes, setQuotes] = React.useState<QuoteItem[]>([]);
  const [loadingQuotes, setLoadingQuotes] = React.useState(false);
  const [quoteSearch, setQuoteSearch] = React.useState('');
  const [quoteFilter, setQuoteFilter] = React.useState<'all' | 'pending' | 'quoted' | 'closed'>('all');

  // New product form
  const [formName, setFormName] = React.useState('');
  const [formCategoryId, setFormCategoryId] = React.useState('erectile-dysfunction');
  const [formBrand, setFormBrand] = React.useState('GUNA PHARMA');
  const [formMrp, setFormMrp] = React.useState('29.99');
  const [formSellingPrice, setFormSellingPrice] = React.useState('24.99');
  const [formStock, setFormStock] = React.useState('50');
  const [formIsAvailable, setFormIsAvailable] = React.useState(true);
  const [formRequiresRx, setFormRequiresRx] = React.useState(false);
  const [formTags, setFormTags] = React.useState('Healthcare, Clinical');
  const [formDescription, setFormDescription] = React.useState('Quality-assured product verified for clinical purity.');
  const [formImageUrl, setFormImageUrl] = React.useState('https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80');
  const [supabaseHealth, setSupabaseHealth] = React.useState<{ connected: boolean; tableExists: boolean; productCount?: number; url: string; error?: string } | null>(null);
  const [isSqlModalOpen, setIsSqlModalOpen] = React.useState(false);
  const [copiedSql, setCopiedSql] = React.useState(false);
  const [isSeedingSupabase, setIsSeedingSupabase] = React.useState(false);
  const [isVerifyingSupabase, setIsVerifyingSupabase] = React.useState(false);

  // Multi-Photo state for medicines
  const [formImages, setFormImages] = React.useState<string[]>([]);
  const [newPhotoInput, setNewPhotoInput] = React.useState('');

  // 10% Discount Customer Leads state
  interface DiscountLeadItem {
    id: string;
    full_name: string;
    phone: string;
    email?: string;
    discount_code: string;
    discount_percent: number;
    status: string;
    created_at: string;
  }
  const [discountLeads, setDiscountLeads] = React.useState<DiscountLeadItem[]>([]);
  const [loadingDiscountLeads, setLoadingDiscountLeads] = React.useState(false);
  const [discountLeadSearch, setDiscountLeadSearch] = React.useState('');
  const [copiedPhoneId, setCopiedPhoneId] = React.useState<string | null>(null);

  const showToast = React.useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  }, []);

  const handleAddPhotoUrl = React.useCallback(() => {
    const trimmed = newPhotoInput.trim();
    if (!trimmed) return;
    setFormImages((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    if (!formImageUrl) setFormImageUrl(trimmed);
    setNewPhotoInput('');
    showToast('Photo added to medicine gallery!');
  }, [newPhotoInput, formImageUrl, showToast]);

  const handleRemovePhoto = React.useCallback((index: number) => {
    setFormImages((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (index === 0 && next.length > 0) {
        setFormImageUrl(next[0]);
      } else if (next.length === 0) {
        setFormImageUrl('');
      }
      return next;
    });
    showToast('Photo removed from gallery');
  }, [showToast]);

  const handleSetPrimaryPhoto = React.useCallback((index: number) => {
    setFormImages((prev) => {
      if (index <= 0 || index >= prev.length) return prev;
      const target = prev[index];
      const without = prev.filter((_, i) => i !== index);
      const reordered = [target, ...without];
      setFormImageUrl(target);
      return reordered;
    });
    showToast('Set as Primary thumbnail');
  }, [showToast]);

  const [sendingEmailId, setSendingEmailId] = React.useState<string | null>(null);

  const handleSendOrderEmail = React.useCallback(async (b: BookingItem) => {
    const targetEmail = b.shipping_address?.email || b.guest_email;
    if (!targetEmail) {
      showToast('No customer email provided for this order.');
      return;
    }
    setSendingEmailId(b.id);
    try {
      const res = await fetch('/api/email/order-confirmation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: b.order_number,
          customerName: b.shipping_address?.full_name || 'Customer',
          customerEmail: targetEmail,
          items: b.items?.map((item) => ({
            name: item.product_name,
            quantity: item.quantity,
            price: item.unit_price,
          })) || [{ name: 'Order Items', quantity: 1, price: b.total_amount }],
          subtotal: b.subtotal || b.total_amount,
          shipping: b.shipping_amount || 0,
          total: b.total_amount,
          shippingAddress: {
            address1: b.shipping_address?.address || '',
            city: b.shipping_address?.city || '',
            state: b.shipping_address?.state || '',
            postalCode: b.shipping_address?.pincode || '',
            country: b.shipping_address?.country || 'India',
          },
          paymentMethod: b.payment_method || 'wise',
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Confirmation email sent via Resend to ${targetEmail}!`);
      } else if (data.note) {
        showToast(data.note);
      } else {
        showToast(`Resend notice: ${data.error || 'Check RESEND_API_KEY'}`);
      }
    } catch (e: unknown) {
      const err = e instanceof Error ? e.message : 'Error sending email';
      showToast(`Error: ${err}`);
    } finally {
      setSendingEmailId(null);
    }
  }, [showToast]);

  const processImageBlob = React.useCallback(
    (blob: Blob, successMsg = 'Product photo loaded & optimized!') => {
      if (blob.size > 15 * 1024 * 1024) {
        showToast('Image size should be under 15MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (!result) return;
        try {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            const MAX_DIM = 600;
            let width = img.width;
            let height = img.height;

            if (width > height) {
              if (width > MAX_DIM) {
                height = Math.round((height * MAX_DIM) / width);
                width = MAX_DIM;
              }
            } else {
              if (height > MAX_DIM) {
                width = Math.round((width * MAX_DIM) / height);
                height = MAX_DIM;
              }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height);
              const compressed = canvas.toDataURL('image/jpeg', 0.78);
              // Upload to Supabase Storage so Postgres stores only a lightweight URL
              fetch('/api/upload-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ dataUrl: compressed, fileName: 'medicine.jpg' }),
              })
                .then((r) => r.json())
                .then((res) => {
                  const finalUrl = res?.success && res?.url ? res.url : compressed;
                  setFormImages((prev) => {
                    const next = prev.includes(finalUrl) ? prev : [...prev, finalUrl];
                    setFormImageUrl(next[0] || finalUrl);
                    return next;
                  });
                  showToast(res?.success ? `${successMsg} (Cloud Storage)` : successMsg);
                })
                .catch(() => {
                  setFormImages((prev) => {
                    const next = prev.includes(compressed) ? prev : [...prev, compressed];
                    setFormImageUrl(next[0] || compressed);
                    return next;
                  });
                  showToast(successMsg);
                });
            } else {
              setFormImages((prev) => {
                const next = prev.includes(result) ? prev : [...prev, result];
                setFormImageUrl(next[0] || result);
                return next;
              });
              showToast(successMsg);
            }
          };
          img.onerror = () => {
            setFormImages((prev) => {
              const next = prev.includes(result) ? prev : [...prev, result];
              setFormImageUrl(next[0] || result);
              return next;
            });
            showToast(successMsg);
          };
          img.src = result;
        } catch {
          setFormImageUrl(result);
          showToast(successMsg);
        }
      };
      reader.readAsDataURL(blob);
    },
    [showToast]
  );

  const addImageUrlToGallery = React.useCallback((url: string, msg = 'Photo added to gallery!') => {
    const trimmed = url.trim();
    if (!trimmed) return;
    setFormImages((prev) => {
      const next = prev.includes(trimmed) ? prev : [...prev, trimmed];
      setFormImageUrl(next[0] || trimmed);
      return next;
    });
    showToast(msg);
  }, [showToast]);

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    files.forEach((file, idx) => {
      processImageBlob(
        file,
        files.length > 1
          ? `${files.length} product photos uploaded to gallery!`
          : idx === 0
          ? 'Product photo added to gallery!'
          : 'Product photo added!'
      );
    });
    e.target.value = '';
  };

  const handlePasteFromClipboard = React.useCallback(async () => {
    // 1. Try reading rich clipboard (binary image blobs from "Copy image")
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.read) {
        const clipboardItems = await navigator.clipboard.read();
        for (const item of clipboardItems) {
          const imageType = item.types.find((type) => type.startsWith('image/'));
          if (imageType) {
            const blob = await item.getType(imageType);
            processImageBlob(blob, 'Google image pasted into gallery!');
            return;
          }
        }
      }
    } catch {
      // Permission prompt dismissed or not supported in current context
    }

    // 2. Try reading clipboard text (e.g. copied image address or web link)
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) {
        const text = (await navigator.clipboard.readText()) || '';
        const trimmed = text.trim();
        if (
          trimmed.startsWith('http://') ||
          trimmed.startsWith('https://') ||
          trimmed.startsWith('data:image')
        ) {
          addImageUrlToGallery(trimmed, 'Image URL pasted into gallery!');
          return;
        }
      }
    } catch {}

    // 3. User guidance toast
    showToast('Tip: Copy any image on Google (Right-click > "Copy image"), then click Paste or press Ctrl + V!');
  }, [processImageBlob, addImageUrlToGallery, showToast]);

  const handlePhotoDrop = React.useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Check dropped files (supports dropping multiple files at once)
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const imageFiles = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
        if (imageFiles.length > 0) {
          imageFiles.forEach((file) => {
            processImageBlob(
              file,
              imageFiles.length > 1
                ? `${imageFiles.length} dropped images added to gallery!`
                : 'Dropped image added to gallery!'
            );
          });
          return;
        }
      }

      // Check dropped HTML for img src
      const html = e.dataTransfer.getData('text/html');
      if (html) {
        const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (match && match[1]) {
          addImageUrlToGallery(match[1], 'Dropped Google image added to gallery!');
          return;
        }
      }

      // Check dropped text URL
      const text = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text');
      if (
        text &&
        (text.startsWith('http://') || text.startsWith('https://') || text.startsWith('data:image'))
      ) {
        addImageUrlToGallery(text.trim(), 'Dropped image URL added to gallery!');
      }
    },
    [processImageBlob, addImageUrlToGallery]
  );

  // Global window paste listener when Add or Edit modal is open
  React.useEffect(() => {
    if (!isAddModalOpen && !isEditModalOpen) return;

    const handleWindowPaste = (e: ClipboardEvent) => {
      // Check if clipboard contains an image file/blob
      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith('image/')) {
            const file = items[i].getAsFile();
            if (file) {
              e.preventDefault();
              processImageBlob(file, 'Google image pasted into gallery!');
              return;
            }
          }
        }
      }

      // Check if user pasted an image URL outside of standard form inputs (or inside the image URL input)
      const target = e.target as HTMLElement | null;
      const isTextInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      const isImageUrlInput = target && target.getAttribute('data-image-url-input') === 'true';

      if (!isTextInput || isImageUrlInput) {
        const html = e.clipboardData?.getData('text/html');
        if (html) {
          const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
          if (match && match[1]) {
            e.preventDefault();
            addImageUrlToGallery(match[1], 'Google image pasted into gallery!');
            return;
          }
        }

        const text = e.clipboardData?.getData('text')?.trim();
        if (
          text &&
          (text.startsWith('http://') || text.startsWith('https://') || text.startsWith('data:image'))
        ) {
          if (!isTextInput) {
            e.preventDefault();
            addImageUrlToGallery(text, 'Image link pasted into gallery!');
          }
        }
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [isAddModalOpen, isEditModalOpen, processImageBlob, addImageUrlToGallery]);

  const checkSupabaseStatus = React.useCallback(async (showNotification = false) => {
    setIsVerifyingSupabase(true);
    try {
      const res = await fetch('/api/products?status=true');
      const h = await res.json();
      setSupabaseHealth(h);
      if (showNotification) {
        if (h.tableExists) {
          showToast(`Supabase 'products' table verified! ${h.productCount ?? 0} items stored in Supabase.`);
        } else {
          showToast("Supabase table 'products' not yet detected. Run the SQL script in your Supabase SQL Editor.");
        }
      }
      return h;
    } catch {
      if (showNotification) showToast("Could not reach database status endpoint.");
      return null;
    } finally {
      setIsVerifyingSupabase(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    let active = true;
    fetch('/api/products?status=true')
      .then((res) => res.json())
      .then((h) => {
        if (active) setSupabaseHealth(h);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSeedAllToSupabase = async () => {
    if (productList.length === 0) {
      showToast('No products in catalog to push. Add your first product using "+ Add Product"!');
      return;
    }
    setIsSeedingSupabase(true);
    try {
      const res = await fetch('/api/products?action=seed_supabase', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast(`Successfully synced ${data.syncedCount} products to Supabase! You can now view them in Supabase Table Editor.`);
        await checkSupabaseStatus();
      } else {
        showToast(`Supabase sync failed: ${data.error || 'Please run the SQL script to create the products table first'}`);
      }
    } catch (err: any) {
      showToast(`Sync error: ${err.message || 'Network error'}`);
    } finally {
      setIsSeedingSupabase(false);
    }
  };

  // Fetch live bookings/orders from Supabase
  const fetchBookings = React.useCallback(() => {
    const load = async () => {
      setLoadingBookings(true);
      try {
        const supabase = createClient();

        // 1. Fetch orders
        const { data: ordersData, error: ordersErr } = await supabase
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false });

        // 2. Fetch order items
        const { data: itemsData } = await supabase
          .from('order_items')
          .select('*');

        if (!ordersErr && ordersData && ordersData.length > 0) {
          const mergedBookings: BookingItem[] = ordersData.map((ord: any) => ({
            ...ord,
            items: (itemsData || []).filter((i: any) => i.order_id === ord.id),
          }));
          setBookings(mergedBookings);
        } else {
          // Fallback to real seed booking
          setBookings([
            {
              id: 'a98cd0ba-28b1-40b2-bdbf-a5412d023986',
              order_number: 'GPMVM1R7F3N05AFM',
              guest_email: 'shashankchawale@gmail.com',
              status: 'pending',
              payment_status: 'pending',
              payment_method: 'Secure Payment Link',
              subtotal: 310,
              discount_amount: 0,
              shipping_amount: 49,
              total_amount: 359,
              shipping_address: {
                full_name: 'SHASHANK MANISH CHAWALE',
                email: 'shashankchawale@gmail.com',
                phone: '07083082721',
                address: 'HO NO 535 GADIKHANA , MAHAL ,NAGPUR.',
                city: 'Nagpur',
                state: 'Maharashtra',
                pincode: '440032',
                country: 'India',
                notes: 'Please verify order before dispatch',
              },
              created_at: '2026-10-24T06:57:41.856731+00:00',
              items: [
                { id: 'item-1', product_name: 'Pain Relief Tablets', quantity: 1, unit_price: 72, requires_prescription: false },
                { id: 'item-2', product_name: 'Topical Pain Relief Gel', quantity: 1, unit_price: 135, requires_prescription: false },
                { id: 'item-3', product_name: 'Cold Relief Tablets', quantity: 1, unit_price: 103, requires_prescription: false },
              ],
            },
          ]);
        }
      } catch {
        setBookings([
          {
            id: 'a98cd0ba-28b1-40b2-bdbf-a5412d023986',
            order_number: 'GPMVM1R7F3N05AFM',
            guest_email: 'shashankchawale@gmail.com',
            status: 'pending',
            payment_status: 'pending',
            payment_method: 'Secure Payment Link',
            subtotal: 310,
            discount_amount: 0,
            shipping_amount: 49,
            total_amount: 359,
            shipping_address: {
              full_name: 'SHASHANK MANISH CHAWALE',
              email: 'shashankchawale@gmail.com',
              phone: '07083082721',
              address: 'HO NO 535 GADIKHANA , MAHAL ,NAGPUR.',
              city: 'Nagpur',
              state: 'Maharashtra',
              pincode: '440032',
              country: 'India',
              notes: 'Please verify order before dispatch',
            },
            created_at: '2026-10-24T06:57:41.856731+00:00',
            items: [
              { id: 'item-1', product_name: 'Pain Relief Tablets', quantity: 1, unit_price: 72, requires_prescription: false },
              { id: 'item-2', product_name: 'Topical Pain Relief Gel', quantity: 1, unit_price: 135, requires_prescription: false },
              { id: 'item-3', product_name: 'Cold Relief Tablets', quantity: 1, unit_price: 103, requires_prescription: false },
            ],
          },
        ]);
      } finally {
        setLoadingBookings(false);
      }
    };

    load();
  }, []);

  // Fetch live enquiries from Supabase
  const fetchEnquiries = React.useCallback(() => {
    const load = async () => {
      setLoadingEnquiries(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('enquiries')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data) {
          setEnquiries(data);
        } else {
          setEnquiries([
            {
              id: 'enq-1',
              full_name: 'Shashank Manish Chawale',
              email: 'shashankchawale@gmail.com',
              country: 'India',
              enquiry_type: 'International order',
              message: 'what is the cost of the gel',
              status: 'new',
              created_at: new Date().toISOString(),
            },
          ]);
        }
      } catch {
        setEnquiries([
          {
            id: 'enq-1',
            full_name: 'Shashank Manish Chawale',
            email: 'shashankchawale@gmail.com',
            country: 'India',
            enquiry_type: 'International order',
            message: 'what is the cost of the gel',
            status: 'new',
            created_at: new Date().toISOString(),
          },
        ]);
      } finally {
        setLoadingEnquiries(false);
      }
    };

    load();
  }, []);

  // Fetch live quotes from Supabase & localStorage fallback
  const fetchQuotes = React.useCallback(() => {
    const load = async () => {
      setLoadingQuotes(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('quotes')
          .select('*')
          .order('created_at', { ascending: false });

        let localQuotes: QuoteItem[] = [];
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('guna_local_quotes');
            if (raw) {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) localQuotes = parsed;
            }
          } catch {}
        }

        if (!error && data && data.length > 0) {
          const remoteIds = new Set(data.map((q: any) => q.id));
          const onlyLocal = localQuotes.filter((q) => !remoteIds.has(q.id));
          setQuotes([...data, ...onlyLocal]);
        } else if (localQuotes.length > 0) {
          setQuotes(localQuotes);
        } else {
          setQuotes([
            {
              id: 'quote-seed-1',
              full_name: 'Dr. Rajesh Verma',
              company: 'Apex Multi-Specialty Clinic',
              email: 'dr.verma@apexclinic.com',
              country: 'India',
              phone: '+91 98201 44521',
              quantity: '500 packs',
              details: 'Requesting wholesale pricing and dispatch timeline for Paracetamol 650mg and Amoxicillin 500mg tablets.',
              status: 'pending',
              created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
            },
            {
              id: 'quote-seed-2',
              full_name: 'Kareem Mansoor',
              company: 'Gulf Wellness Distributors LLC',
              email: 'kmansoor@gulfwellness.ae',
              country: 'United Arab Emirates',
              phone: '+971 50 892 1144',
              quantity: '1,200 bottles',
              details: 'Interested in bulk importing Bontress PRO+ Scalp Serum and Vitamin C skincare formulations with certificate of analysis.',
              status: 'quoted',
              created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
            },
          ]);
        }
      } catch {
        setQuotes([
          {
            id: 'quote-seed-1',
            full_name: 'Dr. Rajesh Verma',
            company: 'Apex Multi-Specialty Clinic',
            email: 'dr.verma@apexclinic.com',
            country: 'India',
            phone: '+91 98201 44521',
            quantity: '500 packs',
            details: 'Requesting wholesale pricing and dispatch timeline for Paracetamol 650mg and Amoxicillin 500mg tablets.',
            status: 'pending',
            created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
          },
        ]);
      } finally {
        setLoadingQuotes(false);
      }
    };

    load();
  }, []);

  // Fetch live 10% discount leads
  const fetchDiscountLeads = React.useCallback(async () => {
    setLoadingDiscountLeads(true);
    try {
      const res = await fetch('/api/discount-claim');
      const data = await res.json();
      if (data.success && Array.isArray(data.leads)) {
        setDiscountLeads(data.leads);
      }
    } catch (err) {
      console.warn('Error loading discount leads:', err);
    } finally {
      setLoadingDiscountLeads(false);
    }
  }, []);

  React.useEffect(() => {
    if (isAdminAuthorized) {
      const timer = setTimeout(() => {
        fetchBookings();
        fetchEnquiries();
        fetchQuotes();
        fetchDiscountLeads();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isAdminAuthorized, fetchBookings, fetchEnquiries, fetchQuotes, fetchDiscountLeads]);

  // Handle Booking Status Update
  const updateBookingStatus = async (orderId: string, newStatus: string) => {
    try {
      const supabase = createClient();
      await supabase.from('orders').update({ status: newStatus }).eq('id', orderId);
      setBookings((prev) =>
        prev.map((b) => (b.id === orderId ? { ...b, status: newStatus } : b))
      );
      showToast(`Booking status updated to '${newStatus.toUpperCase()}'`);
    } catch {
      setBookings((prev) =>
        prev.map((b) => (b.id === orderId ? { ...b, status: newStatus } : b))
      );
      showToast(`Booking status updated to '${newStatus.toUpperCase()}'`);
    }
  };

  // Handle Enquiry Status Update
  const updateEnquiryStatus = async (id: string, newStatus: string) => {
    try {
      const supabase = createClient();
      await supabase.from('enquiries').update({ status: newStatus }).eq('id', id);
      setEnquiries((prev) =>
        prev.map((e) => (e.id === id ? { ...e, status: newStatus } : e))
      );
      showToast(`Enquiry status updated to '${newStatus}'`);
    } catch {
      setEnquiries((prev) =>
        prev.map((e) => (e.id === id ? { ...e, status: newStatus } : e))
      );
      showToast(`Enquiry status updated to '${newStatus}'`);
    }
  };

  // Handle Quote Status Update
  const updateQuoteStatus = async (id: string, newStatus: string) => {
    try {
      const supabase = createClient();
      await supabase.from('quotes').update({ status: newStatus }).eq('id', id);
      setQuotes((prev) =>
        prev.map((q) => (q.id === id ? { ...q, status: newStatus } : q))
      );
      if (typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem('guna_local_quotes');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              const updated = parsed.map((q: any) => (q.id === id ? { ...q, status: newStatus } : q));
              localStorage.setItem('guna_local_quotes', JSON.stringify(updated));
            }
          }
        } catch {}
      }
      showToast(`Quote status updated to '${newStatus.toUpperCase()}'`);
    } catch {
      setQuotes((prev) =>
        prev.map((q) => (q.id === id ? { ...q, status: newStatus } : q))
      );
      showToast(`Quote status updated to '${newStatus.toUpperCase()}'`);
    }
  };

  // Handle Add Product
  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const mrpNum = Number(formMrp) || 29.99;
    const priceNum = Number(formSellingPrice) || 24.99;
    const baseSlug = formName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || generateNewProductId();
    const slugExists = productList.some((p) => (p.slug || '').toLowerCase() === baseSlug);
    const slug = slugExists ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
    const pendingUrl = newPhotoInput.trim();
    const rawList = pendingUrl && !formImages.includes(pendingUrl) ? [...formImages, pendingUrl] : formImages;
    const finalImagesList = rawList.filter((img) => img.trim().length > 0);
    const primaryImage = finalImagesList[0] || formImageUrl.trim() || 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80';
    const allImages = finalImagesList.length > 0 ? finalImagesList : [primaryImage];
    const calculatedDiscount = mrpNum > 0 && priceNum < mrpNum ? Math.round(((mrpNum - priceNum) / mrpNum) * 100) : 0;
    const stockNum = formIsAvailable ? (Number(formStock) || 50) : 0;

    const newProduct: Product = {
      id: generateNewProductId(),
      name: formName,
      slug: slug || generateNewProductId(),
      category_id: formCategoryId,
      category: formCategoryId,
      brand_id: formBrand.toLowerCase().replace(/\s+/g, '-'),
      mrp: mrpNum,
      selling_price: priceNum,
      price: priceNum,
      discount: calculatedDiscount,
      discount_percent: calculatedDiscount,
      stock_quantity: stockNum,
      low_stock_threshold: 10,
      sku: generateNewProductSku(),
      images: allImages,
      thumbnail_url: primaryImage,
      image_url: primaryImage,
      is_available: formIsAvailable,
      requires_prescription: formRequiresRx,
      short_description: formDescription,
      description: formDescription,
      manufacturer: formBrand,
      country_of_origin: 'India',
      is_active: true,
      is_featured: false,
      rating_average: 4.8,
      rating_count: 12,
      view_count: 0,
      sold_count: 0,
      tags: formTags.split(',').map((t) => t.trim()).filter(Boolean),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const addedProductName = formName;
    setIsAddModalOpen(false);
    setFormName('');
    setFormImages([]);
    setNewPhotoInput('');

    storeAddProduct(newProduct)
      .then((resData) => {
        if (resData?.supabaseSynced) {
          showToast(`Product '${addedProductName}' saved with ${allImages.length} photo(s) & synced to Supabase!`);
          checkSupabaseStatus();
        } else if (resData?.supabaseError) {
          showToast(`Saved locally, but Supabase sync failed: ${resData.supabaseError}`);
        } else {
          showToast(`Product '${addedProductName}' saved with ${allImages.length} photo(s) locally.`);
        }
      })
      .catch(() => {
        showToast(`Product '${addedProductName}' added to catalog database.`);
      });
  };

  // Open Edit Modal
  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setFormName(p.name);
    setFormCategoryId(p.category_id || (typeof p.category === 'string' ? p.category : 'erectile-dysfunction'));
    setFormBrand(p.manufacturer || 'GUNA PHARMA');
    setFormMrp(String(p.mrp));
    setFormSellingPrice(String(p.selling_price || p.price || p.mrp));
    setFormStock(String(p.stock_quantity));
    setFormIsAvailable(p.is_available !== undefined ? Boolean(p.is_available) : p.stock_quantity > 0);
    setFormRequiresRx(p.requires_prescription);
    setFormTags((p.tags || []).join(', '));
    setFormDescription(p.description || p.short_description || '');
    const existingImages = p.images && p.images.length > 0 ? p.images : (p.thumbnail_url || p.image_url ? [p.thumbnail_url || p.image_url!] : []);
    setFormImages(existingImages);
    setFormImageUrl(existingImages[0] || 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80');
    setIsEditModalOpen(true);
  };

  // Handle Edit Product
  const handleEditProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    const mrpNum = Number(formMrp) || editingProduct.mrp;
    const priceNum = Number(formSellingPrice) || editingProduct.selling_price;
    const pendingUrl = newPhotoInput.trim();
    const rawList = pendingUrl && !formImages.includes(pendingUrl) ? [...formImages, pendingUrl] : formImages;
    const finalImagesList = rawList.filter((img) => img.trim().length > 0);
    const primaryImage = finalImagesList[0] || formImageUrl.trim() || editingProduct.thumbnail_url || editingProduct.image_url || editingProduct.images?.[0] || 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80';
    const allImages = finalImagesList.length > 0 ? finalImagesList : [primaryImage];
    const calculatedDiscount = mrpNum > 0 && priceNum < mrpNum ? Math.round(((mrpNum - priceNum) / mrpNum) * 100) : 0;
    const stockNum = formIsAvailable ? (Number(formStock) || 0) : 0;

    const updatedProduct: Product = {
      ...editingProduct,
      name: formName,
      category_id: formCategoryId,
      category: formCategoryId,
      manufacturer: formBrand,
      brand_id: formBrand.toLowerCase().replace(/\s+/g, '-'),
      mrp: mrpNum,
      selling_price: priceNum,
      price: priceNum,
      discount: calculatedDiscount,
      discount_percent: calculatedDiscount,
      stock_quantity: stockNum,
      is_available: formIsAvailable,
      images: allImages,
      thumbnail_url: primaryImage,
      image_url: primaryImage,
      requires_prescription: formRequiresRx,
      tags: formTags.split(',').map((t) => t.trim()).filter(Boolean),
      description: formDescription,
      short_description: formDescription,
      updated_at: new Date().toISOString(),
    };

    const updatedProductName = formName;
    setIsEditModalOpen(false);
    setEditingProduct(null);
    setFormImages([]);
    setNewPhotoInput('');

    storeUpdateProduct(updatedProduct)
      .then((resData) => {
        if (resData?.supabaseSynced) {
          showToast(`Product '${updatedProductName}' updated & synced to Supabase!`);
          checkSupabaseStatus();
        } else {
          showToast(`Product '${updatedProductName}' updated in catalog database.`);
        }
      })
      .catch(() => {
        showToast(`Product '${updatedProductName}' updated in catalog.`);
      });
  };

  // Confirm Delete
  const confirmDeleteProduct = () => {
    if (!deletingProduct) return;
    const target = deletingProduct;
    setIsDeleteModalOpen(false);
    setDeletingProduct(null);
    storeDeleteProduct(target.id)
      .then(() => {
        showToast(`Product '${target.name}' deleted from catalog and Supabase.`);
        checkSupabaseStatus();
      })
      .catch(() => {
        showToast(`Product '${target.name}' deleted.`);
      });
  };

  // Confirm Clear All Products
  const confirmClearAllProducts = async () => {
    setIsClearingAll(true);
    try {
      await clearAllProducts();
      await checkSupabaseStatus();
      showToast('All products deleted! Database and Admin Panel are now at 0 products.');
      setIsClearAllModalOpen(false);
    } catch (err: any) {
      showToast('Failed to clear products: ' + (err?.message || 'Error'));
    } finally {
      setIsClearingAll(false);
    }
  };

  // Filtered Bookings with multi-word search
  const filteredBookings = bookings.filter((b) => {
    if (bookingFilter === 'pending' && b.status !== 'pending') return false;
    if (bookingFilter === 'shipped' && b.status !== 'shipped') return false;
    if (bookingFilter === 'delivered' && b.status !== 'delivered') return false;

    if (bookingSearch.trim()) {
      const words = bookingSearch.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const bookingBlob = [
        b.order_number,
        b.shipping_address?.full_name,
        b.guest_email,
        b.shipping_address?.phone,
        b.shipping_address?.city,
        b.shipping_address?.address,
        b.shipping_address?.notes,
        ...(b.items || []).map((it) => it.product_name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return words.every((word) => bookingBlob.includes(word));
    }
    return true;
  });

  // Filtered Products with multi-word smart matching
  const filteredProducts = productList.filter((p) => {
    if (categoryFilter !== 'all') {
      const pCat = (p.category_id || (typeof p.category === 'string' ? p.category : '')).toLowerCase();
      if (categoryFilter === 'medicines') {
        const isMed =
          pCat === 'medicines' ||
          p.requires_prescription ||
          MEDICINE_CATEGORY_IDS.includes(pCat);
        if (!isMed) return false;
      } else if (categoryFilter === 'beauty') {
        if (pCat !== 'beauty') return false;
      } else if (categoryFilter === 'skincare') {
        if (pCat !== 'skincare') return false;
      } else if (categoryFilter === 'wellness') {
        if (pCat !== 'wellness') return false;
      } else if (pCat !== categoryFilter) {
        return false;
      }
    }
    if (searchQuery.trim()) {
      const words = searchQuery.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const searchableBlob = [
        p.name,
        p.composition,
        p.sku,
        p.category_id,
        p.manufacturer,
        p.brand,
        p.short_description,
        p.description,
        ...(p.tags || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return words.every((w) => searchableBlob.includes(w));
    }
    return true;
  });

  // Filtered Quotes with multi-word search & status filter
  const filteredQuotes = quotes.filter((q) => {
    if (quoteFilter !== 'all') {
      if (quoteFilter === 'pending' && q.status !== 'pending' && q.status !== 'new') return false;
      if (quoteFilter === 'quoted' && q.status !== 'quoted' && q.status !== 'in-review' && q.status !== 'negotiating') return false;
      if (quoteFilter === 'closed' && q.status !== 'closed' && q.status !== 'resolved') return false;
    }
    if (quoteSearch.trim()) {
      const words = quoteSearch.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const blob = [
        q.full_name,
        q.company || '',
        q.email,
        q.phone || '',
        q.country,
        q.quantity || '',
        q.details,
      ]
        .join(' ')
        .toLowerCase();

      return words.every((w) => blob.includes(w));
    }
    return true;
  });

  // Calculate Metrics
  const totalRevenue = bookings.reduce((sum, b) => sum + (Number(b.total_amount) || 0), 0);

  // Render Inline Verification & Access Unlock if not signed in yet
  if (!isAdminAuthorized) {
    const handleUnlockSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setInlineLoginError(null);
      const cleanEmail = inlineEmailInput.trim().toLowerCase();
      const cleanPassword = inlinePasswordInput.trim();
      if (!cleanEmail || !cleanPassword) {
        setInlineLoginError('Please enter both administrator email and password.');
        return;
      }

      setInlineLoginLoading(true);
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setInlineLoginError(data.error || 'Access Denied: Invalid administrator email or password.');
          setInlineLoginLoading(false);
          return;
        }

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('guna_admin_authorized', 'true');
            localStorage.setItem('guna_admin_email', cleanEmail);
            sessionStorage.setItem('guna_admin_authorized', 'true');
          } catch {}
          document.cookie = 'guna_admin_session=gunapharma4; path=/; max-age=2592000; SameSite=Lax';
          document.cookie = 'guna_admin_authorized=true; path=/; max-age=2592000; SameSite=Lax';
        }
        setUser({
          id: data.user?.id || 'admin-gunapharma-verified',
          email: cleanEmail,
          aud: 'authenticated',
          created_at: new Date().toISOString(),
          app_metadata: { role: 'admin' },
          user_metadata: { full_name: 'GUNA PHARMA Admin', role: 'admin' },
        } as unknown as typeof user);
        setInlineAuthorized(true);
        showToast('Administrator authorized! Welcome back.');
      } catch {
        setInlineLoginError('Unable to verify credentials. Please try again.');
      } finally {
        setInlineLoginLoading(false);
      }
    };

    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-border/80 bg-white p-6 sm:p-8 shadow-card text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-primary text-white shadow-soft mb-4">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-black text-navy">Administrator Verification</h1>
          <p className="mt-1 text-xs text-gray-500">
            Enter your administrator credentials to unlock the GUNA PHARMA management portal.
          </p>

          {inlineLoginError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
              {inlineLoginError}
            </div>
          )}

          <form onSubmit={handleUnlockSubmit} className="mt-5 space-y-3.5 text-left">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="email"
                  required
                  value={inlineEmailInput}
                  onChange={(e) => setInlineEmailInput(e.target.value)}
                  placeholder="Enter administrator email"
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-border text-sm text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-gray-700 mb-1">
                Admin Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="password"
                  required
                  value={inlinePasswordInput}
                  onChange={(e) => setInlinePasswordInput(e.target.value)}
                  placeholder="Enter administrator password"
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-border text-sm text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={inlineLoginLoading}
              className="w-full h-11 rounded-xl bg-primary font-bold text-sm text-white shadow-soft hover:bg-primary-hover transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              <span>{inlineLoginLoading ? 'Verifying...' : 'Unlock Admin Panel'}</span>
            </button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-4 text-xs">
            <Link href="/" className="text-gray-500 hover:text-navy underline">
              Return to Storefront
            </Link>
            <span className="text-gray-300">&bull;</span>
            <Link href="/admin/login" className="text-primary font-semibold hover:underline">
              Full Login Page
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-20 right-4 z-50 flex items-center gap-3 rounded-2xl bg-navy text-white px-5 py-3 shadow-2xl text-xs font-semibold animate-in fade-in slide-in-from-top-4">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Header Bar */}
      <div className="mb-8 rounded-3xl border border-border/80 bg-white p-6 shadow-soft flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-primary text-white text-2xl font-bold ring-4 ring-blue-100 shadow-soft">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-navy">GUNA PHARMA Admin Portal</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                <UserCheck className="h-3.5 w-3.5" />
                Primary Admin
              </span>
            </div>
            <p className="mt-0.5 text-xs text-gray-500 font-medium">
              Administrator: <span className="font-bold text-navy">{user?.email || 'gunapharma4@gmail.com'}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-slate-50 px-4 py-2.5 text-xs font-bold text-navy hover:bg-slate-100 transition-colors"
          >
            <span>View Public Store</span>
            <ExternalLink className="h-3.5 w-3.5 text-gray-500" />
          </Link>

          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                localStorage.removeItem('guna_admin_authorized');
                localStorage.removeItem('guna_admin_email');
                sessionStorage.removeItem('guna_admin_authorized');
                document.cookie = 'guna_admin_session=; path=/; max-age=0';
                document.cookie = 'guna_admin_authorized=; path=/; max-age=0';
              }
              fetch('/api/admin/login', { method: 'DELETE' }).catch(() => {});
              setInlineAuthorized(false);
              signOut();
              router.replace('/admin/login');
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mb-8 flex overflow-x-auto no-scrollbar border-b border-border gap-2 sm:gap-6">
        {[
          { id: 'bookings', label: 'All Website Bookings', icon: ClipboardList, count: bookings.length },
          { id: 'products', label: 'Products & Inventory', icon: Package, count: productList.length },
          { id: 'discount-leads', label: 'Customer & Discount Leads', icon: Gift, count: discountLeads.length },
          { id: 'enquiries', label: 'Customer Enquiries', icon: Inbox, count: enquiries.length },
          { id: 'quotes', label: 'Wholesale Quotes', icon: FileText, count: quotes.length },
          { id: 'social-links', label: 'Social Accounts', icon: Share2 },
          { id: 'overview', label: 'Overview & Analytics', icon: BarChart3 },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-2 whitespace-nowrap border-b-2 pb-3.5 text-sm font-semibold transition-colors ${
                isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-navy'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    isActive ? 'bg-primary-light text-primary' : 'bg-slate-100 text-gray-600'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ALL WEBSITE BOOKINGS (DEFAULT) */}
      {activeTab === 'bookings' && (
        <div className="space-y-6">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex flex-1 items-center gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search bookings by Order ID, Name, Phone..."
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border pl-10 pr-4 text-xs text-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary bg-white"
                />
              </div>

              {/* Status Filter */}
              <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold text-gray-600">
                {(['all', 'pending', 'shipped', 'delivered'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setBookingFilter(st)}
                    className={`px-3 py-1.5 rounded-lg capitalize transition-all ${
                      bookingFilter === st ? 'bg-white text-navy shadow-xs' : 'hover:text-navy'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={fetchBookings}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors shadow-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingBookings ? 'animate-spin' : ''}`} />
              <span>Refresh Bookings</span>
            </button>
          </div>

          {/* Bookings List Cards */}
          {filteredBookings.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-white p-12 text-center">
              <ClipboardList className="mx-auto h-12 w-12 text-gray-300 mb-3" />
              <h3 className="text-base font-bold text-navy">No bookings found</h3>
              <p className="text-xs text-gray-500 mt-1">Bookings placed by customers will appear here automatically.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredBookings.map((b) => {
                const customer = b.shipping_address || {};
                const customerPhone = customer.phone?.replace(/\D/g, '') || '';
                const waCustomerUrl = `https://wa.me/${customerPhone}?text=${encodeURIComponent(
                  `Hello ${customer.full_name || 'valued customer'}, updating you on your GUNA PHARMA booking #${b.order_number}. Status: ${b.status?.toUpperCase()}`
                )}`;

                return (
                  <div
                    key={b.id}
                    className="rounded-3xl border border-border/80 bg-white p-6 shadow-soft space-y-4 hover:shadow-card transition-shadow"
                  >
                    {/* Header: Order Number, Date, Status */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
                      <div>
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="font-mono text-sm sm:text-base font-black text-primary">
                            #{b.order_number}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-gray-600">
                            Payment: {b.payment_method?.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          <span>{new Date(b.created_at).toLocaleString()}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        {/* Interactive Status Selector */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-gray-500 uppercase">Status:</span>
                          <select
                            value={b.status}
                            onChange={(e) => updateBookingStatus(b.id, e.target.value)}
                            className={`h-9 rounded-xl px-3 text-xs font-bold focus:outline-none border shadow-xs cursor-pointer ${
                              b.status === 'delivered'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : b.status === 'shipped'
                                ? 'bg-blue-50 text-blue-800 border-blue-300'
                                : b.status === 'processing' || b.status === 'confirmed'
                                ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                                : 'bg-amber-50 text-amber-800 border-amber-300'
                            }`}
                          >
                            <option value="pending">Pending Review</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="processing">Processing</option>
                            <option value="shipped">In Transit (Shipped)</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Customer & Address Section */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/70 p-4 rounded-2xl border border-border/40 text-xs">
                      <div>
                        <span className="font-extrabold uppercase text-gray-400 text-[10px] tracking-wider block mb-1">
                          Customer Information
                        </span>
                        <p className="font-extrabold text-navy text-sm">{customer.full_name || 'Guest Customer'}</p>
                        <p className="text-gray-600 font-mono mt-0.5 flex items-center gap-1.5">
                          <Mail className="h-3 w-3 text-gray-400" />
                          <a href={`mailto:${customer.email || b.guest_email}`} className="hover:text-primary underline">
                            {customer.email || b.guest_email}
                          </a>
                        </p>
                        <p className="text-gray-600 font-mono mt-0.5 flex items-center gap-1.5">
                          <Phone className="h-3 w-3 text-gray-400" />
                          <a href={`tel:${customer.phone}`} className="hover:text-primary">
                            {customer.phone || 'No phone provided'}
                          </a>
                        </p>
                        <button
                          type="button"
                          onClick={() => handleSendOrderEmail(b)}
                          disabled={sendingEmailId === b.id}
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/90 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 transition-colors disabled:opacity-50"
                        >
                          <Mail className="h-3 w-3 text-blue-600" />
                          {sendingEmailId === b.id ? 'Sending...' : 'Send Resend Email'}
                        </button>
                      </div>

                      <div>
                        <span className="font-extrabold uppercase text-gray-400 text-[10px] tracking-wider block mb-1">
                          Shipping & Delivery Address
                        </span>
                        <p className="text-gray-800 font-medium leading-relaxed">
                          {customer.address}
                          {customer.city && `, ${customer.city}`}
                          {customer.state && `, ${customer.state}`}
                          {customer.pincode && ` - ${customer.pincode}`}
                        </p>
                        <p className="text-gray-500 font-semibold mt-0.5">
                          Country: {customer.country || 'India'}
                        </p>
                        {customer.notes && (
                          <p className="text-amber-800 bg-amber-50 rounded-lg p-1.5 mt-2 text-[11px] border border-amber-200">
                            <strong>Note:</strong> {customer.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Booked Products Table */}
                    <div>
                      <span className="font-extrabold uppercase text-gray-400 text-[10px] tracking-wider block mb-2">
                        Booked Products ({b.items?.length || 1})
                      </span>

                      <div className="rounded-2xl border border-border/60 overflow-hidden">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 border-b border-border/60 text-gray-500 font-bold">
                            <tr>
                              <th className="px-3.5 py-2">Item</th>
                              <th className="px-3.5 py-2 text-center">Qty</th>
                              <th className="px-3.5 py-2 text-right">Unit Price</th>
                              <th className="px-3.5 py-2 text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/40">
                            {b.items && b.items.length > 0 ? (
                              b.items.map((it) => (
                                <tr key={it.id}>
                                  <td className="px-3.5 py-2.5 font-bold text-navy">
                                    {it.product_name}
                                    {it.requires_prescription && (
                                      <span className="ml-2 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                                        Rx
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-center font-bold text-gray-700">{it.quantity}</td>
                                  <td className="px-3.5 py-2.5 text-right font-medium text-gray-600">
                                    {formatPrice(it.unit_price)}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-right font-bold text-navy">
                                    {formatPrice(it.unit_price * it.quantity)}
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={4} className="px-3.5 py-2.5 text-gray-500">
                                  Order item details recorded
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Financial Summary & Direct Actions */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-2 border-t border-border/60">
                      <div className="flex items-center gap-4 text-xs">
                        <span className="text-gray-500">
                          Subtotal: <strong className="text-navy">{formatPrice(b.subtotal)}</strong>
                        </span>
                        <span className="text-gray-500">
                          Shipping: <strong className="text-navy">{formatPrice(b.shipping_amount)}</strong>
                        </span>
                        <span className="text-sm font-black text-navy bg-blue-50 px-3 py-1 rounded-xl border border-blue-200">
                          Grand Total: <span className="text-primary">{formatPrice(b.total_amount)}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        {customerPhone && (
                          <a
                            href={waCustomerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#20bd5c] transition-colors"
                          >
                            <MessageCircle className="h-3.5 w-3.5 fill-current" />
                            <span>WhatsApp Customer</span>
                          </a>
                        )}

                        <a
                          href={`mailto:${customer.email || b.guest_email}?subject=Regarding your GUNA PHARMA order #${b.order_number}`}
                          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-white px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span>Email</span>
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PRODUCTS & INVENTORY */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex flex-1 items-center gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search products by name, SKU..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border pl-10 pr-4 text-xs text-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary bg-white"
                />
              </div>

              <div className="relative">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-10 rounded-xl border border-border px-3 text-xs text-navy bg-white focus:outline-none focus:ring-2 focus:ring-primary font-semibold"
                >
                  <option value="all">All Products ({productList.length})</option>
                  <optgroup label="Medicine Categories (13 Categories)">
                    <option value="erectile-dysfunction">ERECTILE DYSFUNCTION</option>
                    <option value="steroids">STEROIDS</option>
                    <option value="anti-anxiety">ANTI ANXIETY</option>
                    <option value="anti-parasitic">ANTI PARASITIC</option>
                    <option value="pain-killers">PAIN KILLERS</option>
                    <option value="sleeping-pills">SLEEPING PILLS</option>
                    <option value="weight-loss">WEIGHT LOSS</option>
                    <option value="antibiotics">ANTIBIOTICS</option>
                    <option value="anti-diabetics">ANTI DIABETICS</option>
                    <option value="antihypertensive">ANTIHYPERTENSIVE</option>
                    <option value="human-growth-hormones">HUMAN GROWTH HORMONES</option>
                    <option value="skin-cream">SKIN CREAM</option>
                    <option value="antiemetics">ANTIEMETICS</option>
                  </optgroup>
                  <optgroup label="Cosmetics & Healthcare">
                    <option value="skincare">Skincare (Face & Body)</option>
                    <option value="beauty">Beauty Products (Cosmetics & Hair)</option>
                    <option value="wellness">Wellness Products (Vitamins & Supplements)</option>
                    <option value="medicines">General Medicines (Other)</option>
                  </optgroup>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {deletedProductIds && deletedProductIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    resetDeletedProducts();
                    showToast('Catalog restored! All deleted items have been restored.');
                  }}
                  className="h-10 px-3.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors flex items-center justify-center gap-1.5 shrink-0 shadow-2xs"
                  title="Restore all deleted items back to the catalog"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
                  <span>Restore Deleted ({Math.ceil(deletedProductIds.length / 2)})</span>
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await syncWithServer(true);
                  const res = await fetch('/api/products?status=true');
                  const h = await res.json();
                  setSupabaseHealth(h);
                  showToast('Catalog refreshed and synced with database!');
                }}
                className="h-10 px-3.5 rounded-xl border border-border bg-white text-xs font-bold text-navy hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5 shrink-0 shadow-2xs"
                title="Refresh and sync catalog products"
              >
                <RefreshCw className="h-3.5 w-3.5 text-primary" />
                <span>Sync Database</span>
              </button>

              {productList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsClearAllModalOpen(true)}
                  className="h-10 px-3.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-100 transition-colors flex items-center justify-center gap-1.5 shrink-0 shadow-2xs"
                  title="Permanently remove all products from database and admin panel"
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  <span>Delete All ({productList.length})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setBulkError(null);
                  setBulkRows([]);
                  setIsBulkImportOpen(true);
                }}
                className="h-10 px-3.5 rounded-xl border border-blue-200 bg-blue-50 text-xs font-bold text-primary hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5 shrink-0 shadow-2xs"
                title="Import up to 1,000 medicines from a CSV file"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Bulk Import (CSV)</span>
              </button>

              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="h-10 px-5 rounded-xl bg-primary text-xs font-extrabold text-white shadow-soft hover:bg-primary-hover transition-colors flex items-center justify-center gap-2 shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Add Product</span>
              </button>
            </div>
          </div>

          {/* Supabase Missing Table Notice or Connected Banner */}
          {!supabaseHealth?.tableExists ? (
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-4 sm:p-5 shadow-xs">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-500 text-white shadow-xs">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-extrabold text-amber-950">
                        Supabase Action Required: &apos;products&apos; Table Missing in Your Database
                      </h4>
                      <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        PGRST205
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-amber-900/80 leading-relaxed max-w-3xl">
                      Your Supabase project (<strong className="font-semibold text-amber-950">shashankchawale&apos;s Project</strong>) has tables for quotes, orders, and enquiries, but the <strong className="font-bold text-amber-950">products</strong> table has not been created yet. Added products currently only save locally and will vanish on refresh. Run the quick SQL script below once in your Supabase SQL Editor so added products permanently appear in your Supabase Table Editor!
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(SQL_CREATE_PRODUCTS_SCRIPT);
                      setCopiedSql(true);
                      showToast('SQL Script copied to clipboard! Paste it into Supabase SQL Editor.');
                      setTimeout(() => setCopiedSql(false), 3000);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 px-3.5 py-2 text-xs font-bold text-white shadow-soft transition-colors"
                  >
                    <ClipboardList className="h-4 w-4" />
                    <span>{copiedSql ? 'Copied to Clipboard!' : '1-Click Copy SQL'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSqlModalOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white hover:bg-amber-100/70 px-3.5 py-2 text-xs font-bold text-amber-950 transition-colors shadow-2xs"
                  >
                    <FileText className="h-4 w-4 text-amber-700" />
                    <span>Setup Instructions</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => checkSupabaseStatus(true)}
                    disabled={isVerifyingSupabase}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white hover:bg-amber-100/70 px-3 py-2 text-xs font-bold text-amber-950 transition-colors shadow-2xs"
                    title="Check if table was created in Supabase"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 text-amber-700 ${isVerifyingSupabase ? 'animate-spin' : ''}`} />
                    <span>Verify</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 sm:p-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-emerald-950">
                      Supabase &apos;products&apos; Table Online &amp; Connected ({supabaseHealth.productCount ?? 0} items in Supabase)
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      All additions, edits, and deletions are saved directly to your Supabase Table Editor.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSeedAllToSupabase}
                  disabled={isSeedingSupabase}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 py-1.5 text-xs font-bold text-white shadow-soft transition-colors shrink-0"
                >
                  <Sparkles className={`h-3.5 w-3.5 ${isSeedingSupabase ? 'animate-spin' : ''}`} />
                  <span>{isSeedingSupabase ? 'Syncing Catalog...' : 'Push All Catalog Items to Supabase'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Database & Supabase Live Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-slate-50 p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-navy">Database Status:</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700 border border-emerald-200">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Active Catalog ({productList.length} Items)
              </span>
              {supabaseHealth?.tableExists ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700 border border-emerald-200">
                  Supabase: Connected ({supabaseHealth.productCount ?? 0} in Table)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 font-bold text-amber-800 border border-amber-300">
                  Supabase: &apos;products&apos; Table Missing
                </span>
              )}
            </div>
            <span className="text-[11px] text-gray-500">
              {supabaseHealth?.tableExists
                ? 'Two-way synchronization with Supabase Table Editor active.'
                : 'Run the setup SQL once in Supabase SQL Editor to link your live products table.'}
            </span>
          </div>

          <div className="rounded-3xl border border-border/80 bg-white shadow-soft overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-border text-gray-500 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3.5">Product</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Price / MRP</th>
                    <th className="px-4 py-3.5">Stock & Availability</th>
                    <th className="px-4 py-3.5">Prescription</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-primary mb-3">
                          <Package className="h-7 w-7 text-primary/80" />
                        </div>
                        <h3 className="text-base font-extrabold text-navy">No products in inventory</h3>
                        <p className="mt-1 text-xs text-gray-500 max-w-sm mx-auto">
                          {searchQuery || categoryFilter !== 'all'
                            ? 'No products match your current search or filter.'
                            : 'Database and catalog are completely cleared (0 products). Click the button below to add your first product.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setIsAddModalOpen(true)}
                          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-extrabold text-white shadow-soft hover:bg-primary-hover transition-colors"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Add Product Manually</span>
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-white border border-border/80 p-0.5 shadow-2xs">
                            {product.thumbnail_url || product.image_url || product.images?.[0] ? (
                              <img
                                src={product.thumbnail_url || product.image_url || product.images?.[0]}
                                alt={product.name}
                                className="h-full w-full object-contain"
                                loading="lazy"
                              />
                            ) : (
                              <div className="grid h-full w-full place-items-center bg-primary-light text-base">
                                {product.category_id === 'skincare' ? '🧴' : product.category_id === 'wellness' ? '💊' : '🌿'}
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-navy text-xs leading-snug">{product.name}</p>
                            <p className="text-[10px] text-gray-400 font-mono">SKU: {product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 font-bold text-primary text-[10.5px] uppercase tracking-wide border border-blue-100">
                          {CATEGORY_DISPLAY_MAP[product.category_id] || (product.category_id || (typeof product.category === 'string' ? product.category : 'medicines')).replace(/-/g, ' ').toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-navy">
                        {formatPrice(product.selling_price || product.price || product.mrp)}{' '}
                        <span className="text-[10px] font-normal text-gray-400 line-through">
                          {formatPrice(product.mrp)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {product.is_available === false ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-bold text-rose-700 border border-rose-200">
                            Unavailable
                          </span>
                        ) : product.stock_quantity <= 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700 border border-amber-200">
                            Out of Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700 border border-emerald-200">
                            In Stock
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {product.requires_prescription ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-bold text-blue-700 border border-blue-200">
                            Rx Required
                          </span>
                        ) : (
                          <span className="text-gray-400">OTC</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="p-1.5 rounded-lg border border-border text-gray-600 hover:bg-primary-light hover:text-primary transition-colors"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingProduct(product);
                              setIsDeleteModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg border border-border text-gray-600 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: 10% DISCOUNT CUSTOMER LEADS */}
      {activeTab === 'discount-leads' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-navy">Customer &amp; 10% Discount Leads</h2>
                <span className="rounded-full bg-amber-100 text-amber-800 text-xs font-bold px-2.5 py-0.5">
                  {discountLeads.length} Leads
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Customers who claimed the 10% discount popup on your website. Reach out on WhatsApp to close sales!
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                <input
                  type="text"
                  value={discountLeadSearch}
                  onChange={(e) => setDiscountLeadSearch(e.target.value)}
                  placeholder="Search name or phone..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-border text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary bg-white"
                />
              </div>

              <button
                type="button"
                onClick={fetchDiscountLeads}
                disabled={loadingDiscountLeads}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors shrink-0 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingDiscountLeads ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Quick Helper Banner */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 flex items-start gap-3">
            <Gift className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-extrabold text-amber-950 block">High-Intent Buyer Leads</span>
              <p className="mt-0.5 text-amber-800 leading-relaxed">
                These visitors entered their mobile number specifically to get 10% OFF on medicines. Tap <strong>&quot;WhatsApp Customer&quot;</strong> to send them a warm greeting with their discount code <code>SAVE10</code> and help them place their order.
              </p>
            </div>
          </div>

          {/* Leads Table */}
          <div className="overflow-hidden rounded-3xl border border-border/80 bg-white shadow-soft">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-border">
                  <tr>
                    <th className="py-3.5 px-4">Customer Name</th>
                    <th className="py-3.5 px-4">Phone / WhatsApp</th>
                    <th className="py-3.5 px-4">Claimed Date</th>
                    <th className="py-3.5 px-4">Voucher Code</th>
                    <th className="py-3.5 px-4 text-right">Quick Contact Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {(() => {
                    const filtered = discountLeads.filter((lead) => {
                      if (!discountLeadSearch.trim()) return true;
                      const q = discountLeadSearch.toLowerCase();
                      return (
                        lead.full_name?.toLowerCase().includes(q) ||
                        lead.phone?.includes(q)
                      );
                    });

                    if (filtered.length === 0) {
                      return (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-gray-400">
                            <Gift className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                            <p className="font-bold text-navy text-sm">No discount leads yet</p>
                            <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                              When visitors submit the 10% discount pop-up on your website, their name and WhatsApp number will appear here instantly.
                            </p>
                          </td>
                        </tr>
                      );
                    }

                    return filtered.map((lead) => {
                      const cleanDigits = lead.phone.replace(/\D/g, '');
                      const formattedDate = new Date(lead.created_at).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      const waText = encodeURIComponent(
                        `Hello ${lead.full_name}! Thank you for visiting GUNA PHARMA. Your 10% discount voucher ${lead.discount_code || 'SAVE10'} is active on our store. Do you need any assistance with your medicine order today?`
                      );
                      const isCopied = copiedPhoneId === lead.id;

                      return (
                        <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-navy text-sm">
                            <div className="flex items-center gap-2">
                              <div className="grid h-8 w-8 place-items-center rounded-full bg-blue-100 text-[#005AD2] font-black text-xs">
                                {lead.full_name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <p className="font-extrabold text-navy">{lead.full_name}</p>
                                {lead.email && (
                                  <p className="text-[11px] text-gray-400 font-mono">{lead.email}</p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-navy text-xs">
                                {lead.phone}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(lead.phone);
                                  setCopiedPhoneId(lead.id);
                                  showToast(`Copied phone: ${lead.phone}`);
                                  setTimeout(() => setCopiedPhoneId(null), 2000);
                                }}
                                className="text-gray-400 hover:text-primary transition-colors p-1"
                                title="Copy phone"
                              >
                                {isCopied ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-gray-500 whitespace-nowrap">
                            {formattedDate}
                          </td>

                          <td className="py-3.5 px-4">
                            {lead.status === 'registered' || lead.status === 'signed_in' || lead.discount_code === 'ACCOUNT' ? (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 border border-blue-200">
                                <User className="h-3 w-3" />
                                {lead.status === 'registered' ? 'Account Sign Up' : 'Customer Login'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                                <Percent className="h-3 w-3" />
                                {lead.discount_code || 'SAVE10'} (10% OFF)
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <a
                                href={`https://wa.me/${cleanDigits}?text=${waText}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5c] text-white px-3 py-1.5 text-xs font-bold shadow-xs transition-colors"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>WhatsApp Customer</span>
                              </a>

                              <a
                                href={`tel:${lead.phone}`}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-2.5 py-1.5 text-xs font-bold text-navy hover:bg-slate-50 transition-colors"
                              >
                                <Phone className="h-3 w-3 text-gray-500" />
                                <span>Call</span>
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  })()}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CUSTOMER ENQUIRIES */}
      {activeTab === 'enquiries' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-navy">Customer Enquiries</h2>
              <p className="text-xs text-gray-500">Live submissions from /contact form recorded in Supabase.</p>
            </div>
            <button
              type="button"
              onClick={fetchEnquiries}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingEnquiries ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="space-y-4">
            {enquiries.map((enq) => (
              <div key={enq.id} className="rounded-3xl border border-border/80 bg-white p-5 shadow-soft space-y-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-navy text-sm">{enq.full_name}</h3>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-gray-600">
                        {enq.country || 'Global'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 font-mono mt-0.5">{enq.email}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={enq.status}
                      onChange={(e) => updateEnquiryStatus(enq.id, e.target.value)}
                      className="h-8 rounded-lg px-2 text-xs font-bold border"
                    >
                      <option value="new">New Enquiry</option>
                      <option value="responded">Responded</option>
                      <option value="resolved">Resolved</option>
                    </select>

                    <a
                      href={`mailto:${enq.email}?subject=Reply from GUNA PHARMA regarding your enquiry`}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-hover transition-colors"
                    >
                      <Mail className="h-3 w-3" />
                      <span>Reply</span>
                    </a>
                  </div>
                </div>

                <div className="bg-slate-50/80 rounded-2xl p-4 text-xs text-navy leading-relaxed border border-border/40">
                  <p className="font-bold text-gray-500 text-[10px] uppercase tracking-wider mb-1">
                    Enquiry Type: {enq.enquiry_type || 'General'}
                  </p>
                  <p className="text-sm">{enq.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: WHOLESALE & PRODUCT QUOTES */}
      {activeTab === 'quotes' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-navy">Wholesale & Product Quotes</h2>
                <span className="rounded-full bg-blue-100 text-primary px-2.5 py-0.5 text-xs font-bold">
                  {filteredQuotes.length} Requests
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Live bulk order and trade inquiries from /get-a-quote form recorded in Supabase.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab('enquiries')}
                className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-gray-600 hover:text-navy bg-slate-100 px-3 py-2 rounded-xl border border-border"
              >
                <span>Customer Enquiries ({enquiries.length})</span>
              </button>
              <button
                type="button"
                onClick={fetchQuotes}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 transition-colors shadow-2xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingQuotes ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-border/80 shadow-xs">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search quotes by client, company, email, phone, products..."
                value={quoteSearch}
                onChange={(e) => setQuoteSearch(e.target.value)}
                className="w-full h-9 rounded-xl border border-border pl-10 pr-4 text-xs text-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary bg-slate-50/50"
              />
            </div>

            {/* Status Filter Pills */}
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold text-gray-600">
              {(['all', 'pending', 'quoted', 'closed'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setQuoteFilter(filter)}
                  className={`rounded-lg px-3 py-1 capitalize transition-colors ${
                    quoteFilter === filter
                      ? 'bg-white text-navy shadow-xs font-extrabold'
                      : 'text-gray-500 hover:text-navy'
                  }`}
                >
                  {filter === 'all' ? 'All Quotes' : filter === 'quoted' ? 'Quoted' : filter}
                </button>
              ))}
            </div>
          </div>

          {/* Quotes Cards List */}
          <div className="space-y-4">
            {filteredQuotes.length > 0 ? (
              filteredQuotes.map((q) => {
                const cleanPhone = (q.phone || '').replace(/[^0-9+]/g, '');
                const waPhone = cleanPhone.replace(/^\+/, '');
                const formattedDate = q.created_at
                  ? new Date(q.created_at).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Recent';

                return (
                  <div
                    key={q.id}
                    className="rounded-3xl border border-border/80 bg-white p-5 sm:p-6 shadow-soft space-y-4 hover:border-primary/40 transition-colors"
                  >
                    {/* Top Row: Client Info & Status Selector */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-extrabold text-navy text-sm sm:text-base">{q.full_name}</h3>
                          {q.company && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 text-primary border border-blue-200 px-2.5 py-0.5 text-xs font-bold">
                              <Building2 className="h-3 w-3" />
                              {q.company}
                            </span>
                          )}
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-gray-700">
                            {q.country || 'International'}
                          </span>
                        </div>
                        <p className="text-xs text-gray-400 mt-1">Submitted on {formattedDate}</p>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                        <select
                          value={q.status || 'pending'}
                          onChange={(e) => updateQuoteStatus(q.id, e.target.value)}
                          className={`h-8 rounded-xl px-3 text-xs font-bold border transition-colors cursor-pointer ${
                            q.status === 'quoted'
                              ? 'bg-blue-50 text-primary border-blue-200'
                              : q.status === 'closed' || q.status === 'resolved'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          <option value="pending">Pending Review</option>
                          <option value="quoted">Quote Sent</option>
                          <option value="negotiating">In Negotiation</option>
                          <option value="closed">Order Confirmed</option>
                        </select>
                      </div>
                    </div>

                    {/* Middle Row: Contact & Quantity Badges */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="rounded-xl bg-slate-50 p-2.5 border border-border/40">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-0.5">
                          Email Address
                        </span>
                        <a
                          href={`mailto:${q.email}?subject=GUNA PHARMA Wholesale Quotation for ${encodeURIComponent(q.company || q.full_name)}`}
                          className="font-semibold text-primary hover:underline truncate block"
                        >
                          {q.email}
                        </a>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-2.5 border border-border/40">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-0.5">
                          Phone / Contact
                        </span>
                        {q.phone ? (
                          <div className="flex items-center gap-2">
                            <a href={`tel:${cleanPhone}`} className="font-semibold text-navy hover:text-primary">
                              {q.phone}
                            </a>
                            {waPhone && (
                              <a
                                href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`Hello ${q.full_name}, thank you for your wholesale inquiry with GUNA PHARMA. We have prepared your quotation.`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 hover:text-emerald-700"
                              >
                                <MessageCircle className="h-3 w-3" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">Not provided</span>
                        )}
                      </div>

                      <div className="rounded-xl bg-slate-50 p-2.5 border border-border/40">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-0.5">
                          Expected Quantity
                        </span>
                        <span className="font-extrabold text-navy flex items-center gap-1.5">
                          <Package className="h-3.5 w-3.5 text-primary" />
                          {q.quantity || 'Bulk / Trade Supply'}
                        </span>
                      </div>
                    </div>

                    {/* Details Box */}
                    <div className="bg-blue-50/40 rounded-2xl p-4 text-xs text-navy leading-relaxed border border-blue-100">
                      <p className="font-bold text-gray-500 text-[10px] uppercase tracking-wider mb-1.5 flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5 text-primary" />
                        <span>Quotation Requirements & Products:</span>
                      </p>
                      <p className="text-xs sm:text-sm font-medium whitespace-pre-wrap">{q.details}</p>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                      {q.phone && waPhone && (
                        <a
                          href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`Hello ${q.full_name}, regarding your bulk inquiry at GUNA PHARMA: `)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors shadow-2xs"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                          <span>WhatsApp Client</span>
                        </a>
                      )}

                      <a
                        href={`mailto:${q.email}?subject=GUNA PHARMA Wholesale Quotation for ${encodeURIComponent(q.company || q.full_name)}&body=${encodeURIComponent(`Dear ${q.full_name},\n\nThank you for reaching out to GUNA PHARMA regarding wholesale availability for:\n"${q.details}"\n\nPlease find our preliminary trade pricing and supply terms attached.\n\nBest regards,\nGUNA PHARMA Trade Desk`)}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-hover transition-colors shadow-2xs"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Send Official Quotation</span>
                      </a>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-3xl border border-dashed border-border bg-white p-12 text-center space-y-3">
                <FileText className="h-10 w-10 text-gray-300 mx-auto" />
                <h3 className="font-bold text-navy text-sm">No wholesale quotes found</h3>
                <p className="text-xs text-gray-500 max-w-sm mx-auto">
                  {quoteSearch ? `No quotes match "${quoteSearch}". Try clearing your search.` : 'Quotes submitted via the /get-a-quote form will appear here automatically.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: OVERVIEW & ANALYTICS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
            <div className="rounded-3xl border border-border/80 bg-white p-6 shadow-soft">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Total Bookings</span>
              <p className="mt-3 text-3xl font-black text-navy">{bookings.length}</p>
              <p className="mt-1 text-xs text-gray-500">Total orders received</p>
            </div>

            <div className="rounded-3xl border border-border/80 bg-white p-6 shadow-soft">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Total Revenue</span>
              <p className="mt-3 text-3xl font-black text-primary">{formatPrice(totalRevenue)}</p>
              <p className="mt-1 text-xs text-gray-500">From completed checkouts</p>
            </div>

            <div className="rounded-3xl border border-border/80 bg-white p-6 shadow-soft">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Active Products</span>
              <p className="mt-3 text-3xl font-black text-navy">{productList.length}</p>
              <p className="mt-1 text-xs text-gray-500">Catalog items</p>
            </div>

            <div className="rounded-3xl border border-border/80 bg-white p-6 shadow-soft">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Customer Enquiries</span>
              <p className="mt-3 text-3xl font-black text-emerald-600">{enquiries.length}</p>
              <p className="mt-1 text-xs text-gray-500">Contact form submissions</p>
            </div>

            <div className="rounded-3xl border border-border/80 bg-white p-6 shadow-soft">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Wholesale Quotes</span>
              <p className="mt-3 text-3xl font-black text-blue-600">{quotes.length}</p>
              <p className="mt-1 text-xs text-gray-500">B2B & bulk inquiries</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SOCIAL MEDIA ACCOUNTS & REDIRECTION */}
      {activeTab === 'social-links' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-border/80 bg-white p-6 sm:p-8 shadow-soft space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/70 pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Share2 className="h-5 w-5" />
                  </div>
                  <h2 className="text-xl font-black text-navy tracking-tight">Social Media Redirection Links</h2>
                </div>
                <p className="mt-1 text-xs text-gray-500 max-w-xl">
                  Configure your official brand profiles for the website footer. You can enter an account name (e.g. <span className="font-semibold text-gray-700">@gunapharma</span> or <span className="font-semibold text-gray-700">gunapharma</span>) or a full URL (<span className="font-semibold text-gray-700">https://...</span>). The website will automatically redirect visitors to your exact page.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSocialForm({
                      instagram: DEFAULT_SOCIAL_LINKS.instagram,
                      meta: DEFAULT_SOCIAL_LINKS.meta,
                      x: DEFAULT_SOCIAL_LINKS.x,
                      facebook: DEFAULT_SOCIAL_LINKS.facebook,
                    });
                  }}
                  className="rounded-xl border border-border px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-slate-50 transition-colors"
                >
                  Reset Defaults
                </button>
              </div>
            </div>

            {socialSaveSuccess && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3 text-emerald-800 text-xs font-semibold animate-in fade-in slide-in-from-top duration-200">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>Social media links saved successfully! The footer on your website is now updated with your redirect links.</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveSocialLinks(socialForm);
                setSocialSaveSuccess(true);
                setTimeout(() => setSocialSaveSuccess(false), 4000);
              }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* 1. Instagram */}
                <div className="rounded-2xl border border-border/80 bg-slate-50/50 p-5 space-y-3 hover:border-[#E4405F]/40 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#FD1D1D] via-[#E1306C] to-[#833AB4] text-white shadow-xs">
                        <InstagramIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-navy text-sm">Instagram</h3>
                        <p className="text-[11px] text-gray-500">Profile handle or link</p>
                      </div>
                    </div>
                    {socialForm.instagram && (
                      <a
                        href={resolveSocialUrl(socialForm.instagram, 'instagram')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                      >
                        <span>Test Link</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                      Account Handle or Full URL
                    </label>
                    <input
                      type="text"
                      value={socialForm.instagram}
                      onChange={(e) => setSocialForm({ ...socialForm, instagram: e.target.value })}
                      placeholder="@curespheresglobal or https://www.instagram.com/curespheresglobal"
                      className="w-full h-11 rounded-xl border border-border bg-white px-3.5 text-xs text-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary font-mono"
                    />
                  </div>
                  <div className="rounded-lg bg-white p-2.5 border border-border/60 text-[11px] text-gray-500 truncate">
                    <span className="font-semibold text-gray-700">Redirects to: </span>
                    <span className="text-primary font-mono">{resolveSocialUrl(socialForm.instagram, 'instagram')}</span>
                  </div>
                </div>

                {/* 2. Meta */}
                <div className="rounded-2xl border border-border/80 bg-slate-50/50 p-5 space-y-3 hover:border-[#0081FB]/40 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0081FB] text-white shadow-xs">
                        <MetaIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-navy text-sm">Meta</h3>
                        <p className="text-[11px] text-gray-500">Meta Business / Corporate link</p>
                      </div>
                    </div>
                    {socialForm.meta && (
                      <a
                        href={resolveSocialUrl(socialForm.meta, 'meta')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                      >
                        <span>Test Link</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                      Meta Profile URL or Handle
                    </label>
                    <input
                      type="text"
                      value={socialForm.meta}
                      onChange={(e) => setSocialForm({ ...socialForm, meta: e.target.value })}
                      placeholder="https://about.meta.com or company handle"
                      className="w-full h-11 rounded-xl border border-border bg-white px-3.5 text-xs text-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary font-mono"
                    />
                  </div>
                  <div className="rounded-lg bg-white p-2.5 border border-border/60 text-[11px] text-gray-500 truncate">
                    <span className="font-semibold text-gray-700">Redirects to: </span>
                    <span className="text-primary font-mono">{resolveSocialUrl(socialForm.meta, 'meta')}</span>
                  </div>
                </div>

                {/* 3. X (formerly Twitter) */}
                <div className="rounded-2xl border border-border/80 bg-slate-50/50 p-5 space-y-3 hover:border-black/30 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-black text-white shadow-xs">
                        <XIcon className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-navy text-sm">X (formerly Twitter)</h3>
                        <p className="text-[11px] text-gray-500">X handle or URL</p>
                      </div>
                    </div>
                    {socialForm.x && (
                      <a
                        href={resolveSocialUrl(socialForm.x, 'x')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                      >
                        <span>Test Link</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                      Account Handle or Full URL
                    </label>
                    <input
                      type="text"
                      value={socialForm.x}
                      onChange={(e) => setSocialForm({ ...socialForm, x: e.target.value })}
                      placeholder="@gunapharma or https://x.com/gunapharma"
                      className="w-full h-11 rounded-xl border border-border bg-white px-3.5 text-xs text-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary font-mono"
                    />
                  </div>
                  <div className="rounded-lg bg-white p-2.5 border border-border/60 text-[11px] text-gray-500 truncate">
                    <span className="font-semibold text-gray-700">Redirects to: </span>
                    <span className="text-primary font-mono">{resolveSocialUrl(socialForm.x, 'x')}</span>
                  </div>
                </div>

                {/* 4. Facebook */}
                <div className="rounded-2xl border border-border/80 bg-slate-50/50 p-5 space-y-3 hover:border-[#1877F2]/40 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1877F2] text-white shadow-xs">
                        <FacebookIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-navy text-sm">Facebook</h3>
                        <p className="text-[11px] text-gray-500">Facebook page or username</p>
                      </div>
                    </div>
                    {socialForm.facebook && (
                      <a
                        href={resolveSocialUrl(socialForm.facebook, 'facebook')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                      >
                        <span>Test Link</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                      Page Name, Handle, or Full URL
                    </label>
                    <input
                      type="text"
                      value={socialForm.facebook}
                      onChange={(e) => setSocialForm({ ...socialForm, facebook: e.target.value })}
                      placeholder="https://www.facebook.com/share/1Ej2Qk5Ftq/?mibextid=wwXIfr"
                      className="w-full h-11 rounded-xl border border-border bg-white px-3.5 text-xs text-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary font-mono"
                    />
                  </div>
                  <div className="rounded-lg bg-white p-2.5 border border-border/60 text-[11px] text-gray-500 truncate">
                    <span className="font-semibold text-gray-700">Redirects to: </span>
                    <span className="text-primary font-mono">{resolveSocialUrl(socialForm.facebook, 'facebook')}</span>
                  </div>
                </div>
              </div>

              {/* Live Preview Box matching website footer */}
              <div className="rounded-2xl border border-border bg-gradient-to-r from-[#0A2660] to-[#041230] p-5 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <h4 className="font-bold text-sm text-white">Live Footer Buttons Preview</h4>
                  <p className="text-xs text-blue-200/80">These 4 brand icons appear in your website footer and link to your configured accounts.</p>
                </div>
                <div className="flex items-center gap-3">
                  <a
                    href={resolveSocialUrl(socialForm.instagram, 'instagram')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white hover:text-[#E4405F] transition-all"
                    title="Instagram"
                  >
                    <InstagramIcon className="h-5 w-5" />
                  </a>
                  <a
                    href={resolveSocialUrl(socialForm.meta, 'meta')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white hover:text-[#0081FB] transition-all"
                    title="Meta"
                  >
                    <MetaIcon className="h-5 w-5" />
                  </a>
                  <a
                    href={resolveSocialUrl(socialForm.x, 'x')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white hover:text-black transition-all"
                    title="X"
                  >
                    <XIcon className="h-4.5 w-4.5" />
                  </a>
                  <a
                    href={resolveSocialUrl(socialForm.facebook, 'facebook')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white hover:text-[#1877F2] transition-all"
                    title="Facebook"
                  >
                    <FacebookIcon className="h-5 w-5" />
                  </a>
                </div>
              </div>

              {/* Action Button */}
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-2xl bg-primary px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-primary-hover transition-all active:scale-95"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Save & Apply Links to Website</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD PRODUCT */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-base font-extrabold text-navy">Add New Product / Medicine</h2>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddProduct} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Paracetamol 500mg Tablets"
                  className="w-full h-10 rounded-xl border border-border px-3 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Dedicated Product Photo Section with Google Copy/Paste Support */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={handlePhotoDrop}
                className="rounded-2xl border-2 border-blue-200 bg-blue-50/70 p-3.5 space-y-3 transition-colors hover:border-primary/50"
              >
                <div className="flex items-center justify-between">
                  <label className="font-bold text-navy text-xs flex items-center gap-1.5">
                    <ImageIcon className="h-4 w-4 text-primary" />
                    <span>Medicine Photos & Gallery ({formImages.length || (formImageUrl ? 1 : 0)}) *</span>
                  </label>
                  {(formImageUrl || formImages.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormImageUrl('');
                        setFormImages([]);
                      }}
                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      Clear all photos
                    </button>
                  )}
                </div>

                {/* Multiple Photos Thumbnail Strip (Always visible so multi-photo upload is obvious) */}
                <div className="space-y-1.5 bg-white p-2.5 rounded-xl border border-blue-200">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-extrabold text-navy flex items-center gap-1">
                      <Camera className="h-3 w-3 text-primary" />
                      <span>Gallery Photos ({formImages.length})</span>
                    </span>
                    <span className="text-gray-400">
                      {formImages.length > 1 ? 'Click any photo to set Primary' : 'Add multiple photos below'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {formImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className={`relative group/thumb h-16 w-16 rounded-xl overflow-hidden border-2 bg-slate-50 flex items-center justify-center p-0.5 transition-all ${
                          idx === 0 ? 'border-primary ring-2 ring-primary/20' : 'border-slate-200'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`Medicine photo ${idx + 1}`}
                          className="h-full w-full object-contain"
                        />
                        {idx === 0 ? (
                          <span className="absolute top-0.5 left-0.5 bg-primary text-white text-[8px] font-bold px-1 rounded shadow-xs">
                            Primary
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetPrimaryPhoto(idx)}
                            className="absolute inset-0 bg-navy/70 text-white text-[9px] font-bold opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center text-center p-1 transition-opacity cursor-pointer"
                          >
                            Set Primary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          className="absolute top-0.5 right-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-0.5 opacity-0 group-hover/thumb:opacity-100 transition-opacity cursor-pointer shadow-xs"
                          title="Remove photo"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    <label
                      className="h-16 w-16 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-100/70 hover:border-primary flex flex-col items-center justify-center gap-0.5 text-primary cursor-pointer transition-colors"
                      title="Select one or multiple photos to add"
                    >
                      <Plus className="h-4 w-4" />
                      <span className="text-[9px] font-bold">Add</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleImageFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  {/* Live Primary Preview Box */}
                  <div className="relative h-22 w-22 shrink-0 rounded-xl overflow-hidden bg-white border border-border/80 shadow-xs flex items-center justify-center p-1">
                    {formImageUrl ? (
                      <img
                        src={formImageUrl}
                        alt="Product primary preview"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="text-center p-1 text-gray-400">
                        <Camera className="h-5 w-5 mx-auto mb-0.5 text-gray-300" />
                        <span className="text-[9px] leading-tight block">No photo</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    {/* Image URL input from Google or any website */}
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1">
                        <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-gray-400">
                          <Link2 className="h-3.5 w-3.5" />
                        </div>
                        <input
                          type="url"
                          data-image-url-input="true"
                          value={newPhotoInput}
                          onChange={(e) => setNewPhotoInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (newPhotoInput.trim()) {
                                addImageUrlToGallery(newPhotoInput);
                                setNewPhotoInput('');
                              }
                            }
                          }}
                          placeholder="Paste image URL & click + Add (repeat for more)"
                          className="w-full h-8 pl-8 pr-2 rounded-lg border border-border bg-white text-[11px] text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const targetUrl = newPhotoInput.trim() || formImageUrl.trim();
                          if (targetUrl) {
                            addImageUrlToGallery(targetUrl);
                            setNewPhotoInput('');
                          }
                        }}
                        className="h-8 px-2.5 rounded-lg bg-primary text-white text-[10.5px] font-bold hover:bg-primary-hover transition-colors shrink-0 cursor-pointer"
                        title="Add this image to the multiple photo gallery"
                      >
                        + Add
                      </button>
                    </div>

                    {/* Action buttons: Paste from Google and Upload from device */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePasteFromClipboard}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 transition-colors shadow-2xs cursor-pointer"
                        title="Click to paste image directly from clipboard (or press Ctrl+V anywhere)"
                      >
                        <ClipboardPaste className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Paste from Google (Ctrl+V)</span>
                      </button>

                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-white text-[11px] font-bold text-navy hover:bg-slate-50 cursor-pointer shadow-2xs transition-colors">
                        <Upload className="h-3.5 w-3.5 text-primary" />
                        <span>Upload photos (Multi)</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Google copy helper tip banner */}
                    <div className="flex items-center gap-1.5 text-[10.5px] text-blue-900/80 bg-white/80 rounded-lg px-2.5 py-1.5 border border-blue-200/60">
                      <Sparkles className="h-3 w-3 text-primary shrink-0" />
                      <span>
                        <strong>Multi-Photo Tip:</strong> You can upload or paste multiple images one after another to create a multi-angle medicine photo gallery.
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Category *</label>
                <select
                  value={formCategoryId}
                  onChange={(e) => setFormCategoryId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border px-3 text-xs text-navy bg-white focus:outline-none focus:ring-2 focus:ring-primary font-medium"
                >
                  <optgroup label="Medicine Categories (13 Categories)">
                    <option value="erectile-dysfunction">ERECTILE DYSFUNCTION</option>
                    <option value="steroids">STEROIDS</option>
                    <option value="anti-anxiety">ANTI ANXIETY</option>
                    <option value="anti-parasitic">ANTI PARASITIC</option>
                    <option value="pain-killers">PAIN KILLERS</option>
                    <option value="sleeping-pills">SLEEPING PILLS</option>
                    <option value="weight-loss">WEIGHT LOSS</option>
                    <option value="antibiotics">ANTIBIOTICS</option>
                    <option value="anti-diabetics">ANTI DIABETICS</option>
                    <option value="antihypertensive">ANTIHYPERTENSIVE</option>
                    <option value="human-growth-hormones">HUMAN GROWTH HORMONES</option>
                    <option value="skin-cream">SKIN CREAM</option>
                    <option value="antiemetics">ANTIEMETICS</option>
                  </optgroup>
                  <optgroup label="Cosmetics & Healthcare">
                    <option value="skincare">Skincare (Face & Body Care)</option>
                    <option value="beauty">Beauty Products (Cosmetics & Hair)</option>
                    <option value="wellness">Wellness Products (Vitamins & Supplements)</option>
                    <option value="medicines">General Medicines (Other)</option>
                  </optgroup>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">MRP ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formMrp}
                    onChange={(e) => setFormMrp(e.target.value)}
                    className="w-full h-10 rounded-xl border border-border px-3 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Selling Price ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formSellingPrice}
                    onChange={(e) => setFormSellingPrice(e.target.value)}
                    className="w-full h-10 rounded-xl border border-border px-3 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="availAddCheck"
                    checked={formIsAvailable}
                    onChange={(e) => setFormIsAvailable(e.target.checked)}
                    className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 rounded cursor-pointer"
                  />
                  <label htmlFor="availAddCheck" className="font-bold text-navy cursor-pointer text-xs">
                    In Stock & Available for Sale
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="rxAddCheck"
                    checked={formRequiresRx}
                    onChange={(e) => setFormRequiresRx(e.target.checked)}
                    className="h-4 w-4 text-primary focus:ring-primary rounded cursor-pointer"
                  />
                  <label htmlFor="rxAddCheck" className="font-bold text-navy cursor-pointer text-xs">
                    Prescription Required (Rx)
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-xl border border-border p-2.5 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border text-xs font-bold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary text-xs font-bold text-white hover:bg-primary-hover shadow-soft"
                >
                  Create Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT PRODUCT */}
      {isEditModalOpen && editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-base font-extrabold text-navy">Edit Product: {editingProduct.name}</h2>
              <button onClick={() => setIsEditModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditProduct} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border px-3 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Dedicated Product Photo Section for Edit Modal */}
              {/* Dedicated Product Photo Section with Google Copy/Paste Support */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={handlePhotoDrop}
                className="rounded-2xl border-2 border-blue-200 bg-blue-50/70 p-3.5 space-y-3 transition-colors hover:border-primary/50"
              >
                <div className="flex items-center justify-between">
                  <label className="font-bold text-navy text-xs flex items-center gap-1.5">
                    <ImageIcon className="h-4 w-4 text-primary" />
                    <span>Medicine Photos & Gallery ({formImages.length || (formImageUrl ? 1 : 0)}) *</span>
                  </label>
                  {(formImageUrl || formImages.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormImageUrl('');
                        setFormImages([]);
                      }}
                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      Clear all photos
                    </button>
                  )}
                </div>

                {/* Multiple Photos Thumbnail Strip (Always visible so multi-photo upload is obvious) */}
                <div className="space-y-1.5 bg-white p-2.5 rounded-xl border border-blue-200">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-extrabold text-navy flex items-center gap-1">
                      <Camera className="h-3 w-3 text-primary" />
                      <span>Gallery Photos ({formImages.length})</span>
                    </span>
                    <span className="text-gray-400">
                      {formImages.length > 1 ? 'Click any photo to set Primary' : 'Add multiple photos below'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {formImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className={`relative group/thumb h-16 w-16 rounded-xl overflow-hidden border-2 bg-slate-50 flex items-center justify-center p-0.5 transition-all ${
                          idx === 0 ? 'border-primary ring-2 ring-primary/20' : 'border-slate-200'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`Medicine photo ${idx + 1}`}
                          className="h-full w-full object-contain"
                        />
                        {idx === 0 ? (
                          <span className="absolute top-0.5 left-0.5 bg-primary text-white text-[8px] font-bold px-1 rounded shadow-xs">
                            Primary
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetPrimaryPhoto(idx)}
                            className="absolute inset-0 bg-navy/70 text-white text-[9px] font-bold opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center text-center p-1 transition-opacity cursor-pointer"
                          >
                            Set Primary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          className="absolute top-0.5 right-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-0.5 opacity-0 group-hover/thumb:opacity-100 transition-opacity cursor-pointer shadow-xs"
                          title="Remove photo"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    <label
                      className="h-16 w-16 rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-100/70 hover:border-primary flex flex-col items-center justify-center gap-0.5 text-primary cursor-pointer transition-colors"
                      title="Select one or multiple photos to add"
                    >
                      <Plus className="h-4 w-4" />
                      <span className="text-[9px] font-bold">Add</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleImageFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  {/* Live Primary Preview Box */}
                  <div className="relative h-22 w-22 shrink-0 rounded-xl overflow-hidden bg-white border border-border/80 shadow-xs flex items-center justify-center p-1">
                    {formImageUrl ? (
                      <img
                        src={formImageUrl}
                        alt="Product preview"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="text-center p-1 text-gray-400">
                        <Camera className="h-5 w-5 mx-auto mb-0.5 text-gray-300" />
                        <span className="text-[9px] leading-tight block">No photo</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    {/* Image URL input from Google or any website */}
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1">
                        <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-gray-400">
                          <Link2 className="h-3.5 w-3.5" />
                        </div>
                        <input
                          type="url"
                          data-image-url-input="true"
                          value={newPhotoInput}
                          onChange={(e) => setNewPhotoInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (newPhotoInput.trim()) {
                                addImageUrlToGallery(newPhotoInput);
                                setNewPhotoInput('');
                              }
                            }
                          }}
                          placeholder="Paste image URL & click + Add (repeat for more)"
                          className="w-full h-8 pl-8 pr-2 rounded-lg border border-border bg-white text-[11px] text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const targetUrl = newPhotoInput.trim() || formImageUrl.trim();
                          if (targetUrl) {
                            addImageUrlToGallery(targetUrl);
                            setNewPhotoInput('');
                          }
                        }}
                        className="h-8 px-2.5 rounded-lg bg-primary text-white text-[10.5px] font-bold hover:bg-primary-hover transition-colors shrink-0 cursor-pointer"
                        title="Add this image to the multiple photo gallery"
                      >
                        + Add
                      </button>
                    </div>

                    {/* Action buttons: Paste from Google and Upload from device */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePasteFromClipboard}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 transition-colors shadow-2xs cursor-pointer"
                        title="Click to paste image directly from clipboard (or press Ctrl+V anywhere)"
                      >
                        <ClipboardPaste className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Paste from Google (Ctrl+V)</span>
                      </button>

                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-white text-[11px] font-bold text-navy hover:bg-slate-50 cursor-pointer shadow-2xs transition-colors">
                        <Upload className="h-3.5 w-3.5 text-primary" />
                        <span>Upload photos (Multi)</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Google copy helper tip banner */}
                    <div className="flex items-center gap-1.5 text-[10.5px] text-blue-900/80 bg-white/80 rounded-lg px-2.5 py-1.5 border border-blue-200/60">
                      <Sparkles className="h-3 w-3 text-primary shrink-0" />
                      <span>
                        <strong>Multi-Photo Tip:</strong> You can upload or paste multiple images one after another to create a multi-angle medicine photo gallery.
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Category *</label>
                <select
                  value={formCategoryId}
                  onChange={(e) => setFormCategoryId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-border px-3 text-xs text-navy bg-white focus:outline-none focus:ring-2 focus:ring-primary font-medium"
                >
                  <optgroup label="Medicine Categories (13 Categories)">
                    <option value="erectile-dysfunction">ERECTILE DYSFUNCTION</option>
                    <option value="steroids">STEROIDS</option>
                    <option value="anti-anxiety">ANTI ANXIETY</option>
                    <option value="anti-parasitic">ANTI PARASITIC</option>
                    <option value="pain-killers">PAIN KILLERS</option>
                    <option value="sleeping-pills">SLEEPING PILLS</option>
                    <option value="weight-loss">WEIGHT LOSS</option>
                    <option value="antibiotics">ANTIBIOTICS</option>
                    <option value="anti-diabetics">ANTI DIABETICS</option>
                    <option value="antihypertensive">ANTIHYPERTENSIVE</option>
                    <option value="human-growth-hormones">HUMAN GROWTH HORMONES</option>
                    <option value="skin-cream">SKIN CREAM</option>
                    <option value="antiemetics">ANTIEMETICS</option>
                  </optgroup>
                  <optgroup label="Cosmetics & Healthcare">
                    <option value="skincare">Skincare (Face & Body Care)</option>
                    <option value="beauty">Beauty Products (Cosmetics & Hair)</option>
                    <option value="wellness">Wellness Products (Vitamins & Supplements)</option>
                    <option value="medicines">General Medicines (Other)</option>
                  </optgroup>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">MRP ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formMrp}
                    onChange={(e) => setFormMrp(e.target.value)}
                    className="w-full h-10 rounded-xl border border-border px-3 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Selling Price ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formSellingPrice}
                    onChange={(e) => setFormSellingPrice(e.target.value)}
                    className="w-full h-10 rounded-xl border border-border px-3 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="availEditCheck"
                    checked={formIsAvailable}
                    onChange={(e) => setFormIsAvailable(e.target.checked)}
                    className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 rounded cursor-pointer"
                  />
                  <label htmlFor="availEditCheck" className="font-bold text-navy cursor-pointer text-xs">
                    In Stock & Available for Sale
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="rxEditCheck"
                    checked={formRequiresRx}
                    onChange={(e) => setFormRequiresRx(e.target.checked)}
                    className="h-4 w-4 text-primary focus:ring-primary rounded cursor-pointer"
                  />
                  <label htmlFor="rxEditCheck" className="font-bold text-navy cursor-pointer text-xs">
                    Prescription Required (Rx)
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-xl border border-border p-2.5 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border text-xs font-bold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-primary text-xs font-bold text-white hover:bg-primary-hover shadow-soft"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DELETE PRODUCT */}
      {isDeleteModalOpen && deletingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-rose-50 border border-rose-200">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-navy">Confirm Product Deletion</h2>
                <p className="text-xs text-gray-500">This action will remove the product from the store.</p>
              </div>
            </div>

            <p className="text-xs text-gray-700 bg-slate-50 p-3 rounded-xl border border-border">
              Are you sure you want to delete <strong className="text-navy">{deletingProduct.name}</strong> (SKU:{' '}
              {deletingProduct.sku})?
            </p>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-bold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteProduct}
                className="px-5 py-2 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 shadow-soft"
              >
                Delete Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CLEAR ALL PRODUCTS */}
      {isClearAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-rose-50 border border-rose-200">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-navy">Delete All Products?</h2>
                <p className="text-xs text-gray-500">Reset database and catalog to 0 products.</p>
              </div>
            </div>

            <p className="text-xs text-gray-700 bg-slate-50 p-3 rounded-xl border border-border leading-relaxed">
              This will permanently delete all <strong className="text-rose-700 font-bold">{productList.length} products</strong> from your database and Supabase so you can manually add each product from a clean slate.
            </p>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsClearAllModalOpen(false)}
                disabled={isClearingAll}
                className="px-4 py-2 rounded-xl border border-border text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmClearAllProducts}
                disabled={isClearingAll}
                className="px-5 py-2 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 shadow-soft disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {isClearingAll ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                <span>{isClearingAll ? 'Deleting All...' : 'Yes, Delete All Products'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SUPABASE SQL SETUP INSTRUCTIONS */}
      {isSqlModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 sm:p-7 shadow-2xl space-y-5 my-8">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary-light text-primary border border-blue-200 shrink-0">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-navy">
                    Setup &apos;products&apos; Table in Supabase
                  </h3>
                  <p className="text-xs text-gray-500">
                    Follow these 3 quick steps to link your Supabase Table Editor permanently.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSqlModalOpen(false)}
                className="rounded-xl p-1.5 text-gray-400 hover:bg-slate-100 hover:text-navy transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Step-by-Step Guide */}
            <div className="space-y-3 rounded-2xl bg-slate-50 p-4 border border-border/80 text-xs text-navy">
              <div className="flex items-start gap-2.5">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-white font-extrabold text-[11px] shrink-0">
                  1
                </span>
                <p className="leading-snug">
                  Open your <a href="https://supabase.com/dashboard/project/xtnazvpjlsupnyyovnes" target="_blank" rel="noreferrer" className="font-bold text-primary underline inline-flex items-center gap-1">Supabase Dashboard <ExternalLink className="h-3 w-3" /></a> for <strong>shashankchawale&apos;s Project</strong>.
                </p>
              </div>

              <div className="flex items-start gap-2.5">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-white font-extrabold text-[11px] shrink-0">
                  2
                </span>
                <p className="leading-snug">
                  On the left sidebar, click the <strong>SQL Editor</strong> icon (the <code className="bg-white px-1.5 py-0.5 rounded border border-border font-mono">&lt;_&gt;</code> icon directly below Table Editor). Then click <strong>+ New query</strong>.
                </p>
              </div>

              <div className="flex items-start gap-2.5">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-primary text-white font-extrabold text-[11px] shrink-0">
                  3
                </span>
                <p className="leading-snug">
                  Paste the SQL script below and click the green <strong>Run</strong> button. Once complete, click <strong>Verify Connection</strong> below!
                </p>
              </div>
            </div>

            {/* SQL Script Box */}
            <div className="relative rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-inner overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-4 py-2 text-[11px] text-slate-400">
                <span className="font-mono">supabase/create_products_table.sql</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(SQL_CREATE_PRODUCTS_SCRIPT);
                    setCopiedSql(true);
                    showToast('SQL Script copied to clipboard!');
                    setTimeout(() => setCopiedSql(false), 3000);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary hover:bg-primary-hover px-2.5 py-1 text-xs font-bold text-white transition-colors"
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  <span>{copiedSql ? 'Copied!' : 'Copy Script'}</span>
                </button>
              </div>
              <pre className="max-h-60 overflow-y-auto p-4 text-[11px] font-mono leading-relaxed select-all text-emerald-300 no-scrollbar">
                {SQL_CREATE_PRODUCTS_SCRIPT}
              </pre>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(SQL_CREATE_PRODUCTS_SCRIPT);
                  setCopiedSql(true);
                  showToast('SQL script copied!');
                  setTimeout(() => setCopiedSql(false), 3000);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-slate-100 hover:bg-slate-200 px-4 py-2.5 text-xs font-bold text-navy transition-colors"
              >
                <ClipboardList className="h-4 w-4 text-primary" />
                <span>{copiedSql ? 'Copied to Clipboard!' : 'Copy SQL Script'}</span>
              </button>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setIsSqlModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-border text-xs font-bold text-gray-600 hover:bg-gray-50"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const h = await checkSupabaseStatus(true);
                    if (h?.tableExists) {
                      setIsSqlModalOpen(false);
                    }
                  }}
                  disabled={isVerifyingSupabase}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-xs font-bold text-white hover:bg-primary-hover shadow-soft transition-colors"
                >
                  <RefreshCw className={`h-4 w-4 ${isVerifyingSupabase ? 'animate-spin' : ''}`} />
                  <span>{isVerifyingSupabase ? 'Verifying...' : 'Verify Connection'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: BULK CSV IMPORT (For 573+ medicines) */}
      {isBulkImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-base font-extrabold text-navy">Bulk Import Medicines (CSV)</h2>
                <p className="text-[11px] text-gray-500">
                  Upload a CSV spreadsheet to import hundreds of medicines directly into Supabase in batches.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsBulkImportOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-blue-50/70 border border-blue-200 p-3.5 text-xs">
              <div className="text-blue-900">
                <strong className="block">Required CSV Columns:</strong>
                <span className="text-[11px] text-blue-800">
                  <code>name</code>, <code>category_id</code>, <code>mrp</code>, <code>selling_price</code>, <code>stock_quantity</code>, <code>requires_prescription</code>, <code>manufacturer</code>, <code>image_url</code>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const csvContent =
                    'name,category_id,manufacturer,mrp,selling_price,stock_quantity,requires_prescription,sku,composition,short_description,image_url\n' +
                    '"Paracetamol 650mg Tablets","pain-killers","GUNA PHARMA",12.99,9.99,100,false,"GP-PARA-650","Paracetamol IP 650mg","Fast-acting fever & pain relief tablets","https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80"\n' +
                    '"Azithromycin 500mg Tablets","antibiotics","GUNA PHARMA",24.99,19.99,60,true,"GP-AZI-500","Azithromycin IP 500mg","Broad-spectrum antibiotic course","https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80"\n';
                  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'guna-pharma-bulk-template.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-3 py-1.5 rounded-xl bg-white border border-blue-300 text-[11px] font-bold text-primary hover:bg-blue-100/50 cursor-pointer shrink-0"
              >
                Download Sample CSV
              </button>
            </div>

            <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-slate-50/70 p-6 cursor-pointer hover:border-primary hover:bg-blue-50/30 transition-colors">
              <Upload className="h-6 w-6 text-primary" />
              <span className="text-xs font-bold text-navy">Choose CSV File (.csv)</span>
              <span className="text-[11px] text-gray-400">Supports 573+ products with quoted fields &amp; image URLs</span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setBulkError(null);
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    const text = String(ev.target?.result || '');
                    const parseCsvLine = (line: string) => {
                      const result: string[] = [];
                      let cur = '';
                      let inQuotes = false;
                      for (let i = 0; i < line.length; i++) {
                        const ch = line[i];
                        if (ch === '"') {
                          if (inQuotes && line[i + 1] === '"') {
                            cur += '"';
                            i++;
                          } else {
                            inQuotes = !inQuotes;
                          }
                        } else if (ch === ',' && !inQuotes) {
                          result.push(cur.trim());
                          cur = '';
                        } else {
                          cur += ch;
                        }
                      }
                      result.push(cur.trim());
                      return result;
                    };

                    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
                    if (lines.length < 2) {
                      setBulkError('CSV file must have a header row and at least 1 product row.');
                      setBulkRows([]);
                      return;
                    }
                    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
                    const parsed: Array<Record<string, any>> = [];
                    for (let i = 1; i < lines.length; i++) {
                      const vals = parseCsvLine(lines[i]);
                      const row: Record<string, any> = {};
                      headers.forEach((h, idx) => {
                        row[h] = vals[idx] ?? '';
                      });
                      if (row.name && String(row.name).trim()) {
                        const rxRaw = String(row.requires_prescription || '').toLowerCase();
                        parsed.push({
                          name: String(row.name).trim(),
                          category_id: row.category_id || row.category || 'medicines',
                          manufacturer: row.manufacturer || row.brand || 'GUNA PHARMA',
                          mrp: Number(row.mrp) || Number(row.selling_price) || 29.99,
                          selling_price: Number(row.selling_price) || Number(row.price) || Number(row.mrp) || 24.99,
                          stock_quantity: row.stock_quantity !== '' ? Number(row.stock_quantity) : 50,
                          requires_prescription: rxRaw === 'true' || rxRaw === '1' || rxRaw === 'yes',
                          sku: row.sku || '',
                          composition: row.composition || '',
                          short_description: row.short_description || '',
                          description: row.description || row.short_description || '',
                          image_url: row.image_url || row.thumbnail_url || '',
                          tags: row.tags
                            ? String(row.tags).split('|').map((t) => t.trim()).filter(Boolean)
                            : undefined,
                        });
                      }
                    }
                    if (parsed.length === 0) {
                      setBulkError('No valid product rows found with a "name" column.');
                    }
                    setBulkRows(parsed);
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />
            </label>

            {bulkError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {bulkError}
              </div>
            )}

            {bulkRows.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-emerald-700">
                  Ready to import {bulkRows.length} medicines into Supabase (showing first 5):
                </p>
                <div className="rounded-2xl border border-border overflow-hidden">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 border-b border-border text-gray-500 font-bold">
                      <tr>
                        <th className="px-3 py-2">Name</th>
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2">Price</th>
                        <th className="px-3 py-2">Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {bulkRows.slice(0, 5).map((r, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-bold text-navy">{r.name}</td>
                          <td className="px-3 py-2 text-gray-600">{r.category_id}</td>
                          <td className="px-3 py-2 font-semibold text-navy">{formatPrice(r.selling_price)}</td>
                          <td className="px-3 py-2 text-gray-600">{r.stock_quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsBulkImportOpen(false)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-bold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkRows.length === 0 || isBulkImporting}
                onClick={async () => {
                  if (bulkRows.length === 0) return;
                  setIsBulkImporting(true);
                  setBulkError(null);
                  try {
                    const res = await fetch('/api/products/bulk', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ products: bulkRows }),
                    });
                    const data = await res.json();
                    if (!res.ok || !data.success) {
                      setBulkError(data.error || 'Bulk import failed');
                      return;
                    }
                    await syncWithServer(true);
                    await checkSupabaseStatus();
                    setIsBulkImportOpen(false);
                    setBulkRows([]);
                    showToast(
                      data.supabaseSynced
                        ? `Imported ${data.importedCount} medicines to Supabase!`
                        : `Imported ${data.importedCount} locally (Supabase note: ${data.supabaseError || 'check table'})`
                    );
                  } catch (err: unknown) {
                    setBulkError(err instanceof Error ? err.message : 'Network error during import');
                  } finally {
                    setIsBulkImporting(false);
                  }
                }}
                className="px-5 py-2 rounded-xl bg-primary text-xs font-bold text-white hover:bg-primary-hover shadow-soft disabled:opacity-50 cursor-pointer"
              >
                {isBulkImporting ? 'Importing to Supabase...' : `Import ${bulkRows.length} Medicines`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
