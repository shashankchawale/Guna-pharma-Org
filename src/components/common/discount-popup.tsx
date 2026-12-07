'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Gift,
  X,
  Sparkles,
  Phone,
  User,
  ArrowRight,
  CheckCircle2,
  Copy,
  Check,
  ShoppingBag,
  Percent,
  Clock,
  ShieldCheck,
} from 'lucide-react';

export function DiscountPopup() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = React.useState(false);
  const [floatingVisible, setFloatingVisible] = React.useState(false);

  // Form states
  const [fullName, setFullName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [claimedCode, setClaimedCode] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  // Don't show inside admin portal
  const isAdminRoute = pathname?.startsWith('/admin');

  React.useEffect(() => {
    if (isAdminRoute || typeof window === 'undefined') return;

    let popupTimer: NodeJS.Timeout | null = null;
    const initTimer = setTimeout(() => {
      try {
        const alreadyClaimed = localStorage.getItem('guna_discount_claimed_code');
        const dismissedUntil = localStorage.getItem('guna_discount_dismissed_until');
        const now = Date.now();

        if (alreadyClaimed) {
          setClaimedCode(alreadyClaimed);
          setFloatingVisible(false);
          return;
        }

        if (dismissedUntil && now < Number(dismissedUntil)) {
          // Show the small floating badge so user can re-open if they want
          setFloatingVisible(true);
          return;
        }

        // First time or dismissal expired: show floating badge and trigger popup after 3.5 seconds
        setFloatingVisible(true);

        popupTimer = setTimeout(() => {
          setIsOpen(true);
        }, 3500);
      } catch {
        // Fallback
      }
    }, 0);

    return () => {
      clearTimeout(initTimer);
      if (popupTimer) clearTimeout(popupTimer);
    };
  }, [isAdminRoute]);

  const handleDismiss = () => {
    setIsOpen(false);
    setFloatingVisible(true);
    try {
      // Dismiss for 24 hours
      localStorage.setItem('guna_discount_dismissed_until', String(Date.now() + 24 * 60 * 60 * 1000));
    } catch {}
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();

    if (!cleanName || cleanName.length < 2) {
      setErrorMsg('Please enter your full name');
      return;
    }

    const digits = cleanPhone.replace(/\D/g, '');
    if (!cleanPhone || digits.length < 6) {
      setErrorMsg('Please enter a valid WhatsApp or phone number');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/discount-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: cleanName,
          phone: cleanPhone,
          discountCode: 'SAVE10',
        }),
      });

      const data = await res.json();

      if (data.success) {
        const code = data.code || 'SAVE10';
        setClaimedCode(code);
        try {
          localStorage.setItem('guna_discount_claimed_code', code);
          localStorage.setItem('guna_discount_claimed_phone', cleanPhone);
          localStorage.setItem('guna_discount_claimed_name', cleanName);
          localStorage.setItem('guna_active_coupon', code);
          window.dispatchEvent(new CustomEvent('guna-coupon-applied', { detail: { code } }));
        } catch {}
      } else {
        setErrorMsg(data.error || 'Failed to claim discount. Please try again.');
      }
    } catch (err: unknown) {
      // Even if network drops, award the coupon locally!
      const fallbackCode = 'SAVE10';
      setClaimedCode(fallbackCode);
      try {
        localStorage.setItem('guna_discount_claimed_code', fallbackCode);
        localStorage.setItem('guna_active_coupon', fallbackCode);
      } catch {}
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = () => {
    if (!claimedCode) return;
    try {
      navigator.clipboard.writeText(claimedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
    }
  };

  if (isAdminRoute) return null;

  return (
    <>
      {/* Floating Re-Open Badge on bottom left (opposite of WhatsApp on bottom right) */}
      {floatingVisible && !isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-24 left-4 z-40 flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2.5 text-xs font-extrabold text-white shadow-xl ring-2 ring-white/60 transition-all duration-300 hover:scale-105 hover:shadow-2xl md:bottom-6 md:left-6 cursor-pointer"
          aria-label="Get 10% Discount"
        >
          <Gift className="h-4 w-4 animate-bounce" />
          <span>{claimedCode ? '10% OFF Code: SAVE10' : 'Get 10% OFF'}</span>
          <span className="flex h-2 w-2 rounded-full bg-white animate-ping" />
        </button>
      )}

      {/* Main Modal Backdrop */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl border border-border/80 transition-all transform animate-in zoom-in-95 duration-200"
            role="dialog"
            aria-modal="true"
            aria-labelledby="discount-popup-title"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={handleDismiss}
              className="absolute right-3.5 top-3.5 z-20 grid h-8 w-8 place-items-center rounded-full bg-white/20 text-white backdrop-blur-md hover:bg-white/40 hover:scale-105 transition-all cursor-pointer"
              aria-label="Close discount popup"
            >
              <X className="h-4 w-4 text-white" />
            </button>

            {/* Header Banner */}
            <div className="relative bg-gradient-to-br from-[#005AD2] via-[#004BB8] to-[#00388A] px-6 pt-7 pb-6 text-white text-center">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-300/25 via-transparent to-transparent pointer-events-none" />

              <div className="relative z-10 flex flex-col items-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-3 py-1 text-[11px] font-extrabold tracking-wider text-amber-200 uppercase mb-2.5 backdrop-blur-xs">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300 animate-spin" />
                  Limited Time Voucher
                </span>

                <div className="flex items-center justify-center gap-2">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 shadow-inner">
                    <Percent className="h-6 w-6 text-amber-300 font-black" />
                  </div>
                  <h2
                    id="discount-popup-title"
                    className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight"
                  >
                    Get 10% OFF
                  </h2>
                </div>

                <p className="mt-2 text-xs text-blue-100 max-w-xs leading-relaxed">
                  Save 10% instantly on genuine medicines, healthcare essentials, and global shipping!
                </p>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              {!claimedCode ? (
                // Step 1: Lead Capture Form
                <form onSubmit={handleSubmit} className="space-y-4">
                  {errorMsg && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
                      {errorMsg}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-navy mb-1 flex items-center justify-between">
                      <span>Full Name</span>
                      <span className="text-[10px] text-gray-400 font-normal">Required</span>
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. John Doe"
                        className="w-full h-11 pl-10 pr-4 rounded-xl border border-border text-sm text-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-navy mb-1 flex items-center justify-between">
                      <span>WhatsApp / Phone Number</span>
                      <span className="text-[10px] text-emerald-600 font-semibold">For instant discount code</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. +91 98765 43210"
                        className="w-full h-11 pl-10 pr-4 rounded-xl border border-border text-sm text-navy placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-xl bg-gradient-to-r from-[#005AD2] to-[#0044B0] font-bold text-sm text-white shadow-md hover:from-[#004db5] hover:to-[#003791] hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {loading ? (
                      <span className="inline-flex items-center gap-2">
                        <Clock className="h-4 w-4 animate-spin" /> Unlocking 10% Discount...
                      </span>
                    ) : (
                      <>
                        <span>Claim 10% OFF Now</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center gap-4 text-[11px] text-gray-500 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3 text-emerald-600" /> 100% Secure
                    </span>
                    <span>&bull;</span>
                    <span>Instant coupon code</span>
                    <span>&bull;</span>
                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="text-gray-400 hover:text-gray-600 underline"
                    >
                      No thanks
                    </button>
                  </div>
                </form>
              ) : (
                // Step 2: Code Claimed Screen
                <div className="text-center space-y-4 py-1">
                  <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-emerald-100 animate-in zoom-in duration-300">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>

                  <div>
                    <h3 className="text-xl font-black text-navy">10% Discount Unlocked!</h3>
                    <p className="text-xs text-gray-600 mt-1">
                      Use this promo code at checkout to apply 10% discount on your order.
                    </p>
                  </div>

                  {/* Promo Code Box */}
                  <div className="flex items-center justify-between rounded-2xl border-2 border-dashed border-[#005AD2] bg-blue-50/70 p-3.5">
                    <div className="text-left">
                      <span className="text-[10px] font-bold uppercase text-blue-600 tracking-wider block">
                        Your Coupon Code
                      </span>
                      <span className="text-2xl font-black tracking-wider text-navy font-mono">
                        {claimedCode}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#005AD2] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-300" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="pt-2 flex flex-col gap-2">
                    <Link
                      href="/medicines"
                      onClick={() => setIsOpen(false)}
                      className="w-full h-11 rounded-xl bg-primary font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-2 hover:bg-primary-hover shadow-soft transition-colors"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      <span>Start Shopping with 10% OFF</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="text-xs font-semibold text-gray-500 hover:text-navy py-1"
                    >
                      Continue Browsing
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
