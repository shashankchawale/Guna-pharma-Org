'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Home, Grid, Search, ShoppingCart, User } from 'lucide-react';
import { cn, useIsMounted } from '@/lib/utils';
import { useCartStore } from '@/store/cart';
import { useTranslation } from '@/store/locale';

export function BottomTabBar() {
  const pathname = usePathname();
  const { getItemCount } = useCartStore();
  const { t } = useTranslation();
  const mounted = useIsMounted();
  const cartCount = mounted ? getItemCount() : 0;
  const [navigatingHref, setNavigatingHref] = React.useState<string | null>(null);

  const [prevPathname, setPrevPathname] = React.useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setNavigatingHref(null);
  }

  const tabs = [
    { href: '/', label: t('home', 'Home'), icon: Home, match: '/' },
    { href: '/medicines', label: t('medicines', 'Medicines'), icon: Grid, match: '/medicines' },
    { href: '/catalog', label: 'Search', icon: Search, match: '/catalog' },
    { href: '/cart', label: t('cart', 'Cart'), icon: ShoppingCart, match: '/cart', isCart: true },
    { href: '/account', label: t('account', 'Account'), icon: User, match: '/account' },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-30 md:hidden border-t border-slate-200/90 bg-white/95 backdrop-blur-md shadow-[0_-3px_12px_rgba(0,0,0,0.05)]"
      role="navigation"
      aria-label="Mobile navigation"
    >
      <div className="grid grid-cols-5 h-14 items-center px-1">
        {tabs.map((tab, index) => {
          const isActive = pathname === tab.match || (tab.match !== '/' && pathname.startsWith(tab.match + '/'));
          const isPending = navigatingHref === tab.href && !isActive;
          const Icon = tab.icon;

          return (
            <Link
              key={tab.href + '-' + index}
              href={tab.href}
              prefetch={true}
              aria-label={tab.label}
              title={tab.label}
              onClick={() => {
                if (!isActive) setNavigatingHref(tab.href);
              }}
              className={cn(
                'relative flex h-full items-center justify-center transition-all duration-200',
                isActive
                  ? 'text-primary'
                  : isPending
                  ? 'text-primary'
                  : 'text-gray-500 hover:text-gray-900 active:scale-95'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              <div
                className={cn(
                  'relative flex h-10 w-10 items-center justify-center rounded-xl transition-all',
                  isActive ? 'bg-blue-50 text-primary font-bold' : 'hover:bg-slate-50'
                )}
              >
                <Icon
                  className={cn(
                    'h-5 w-5 transition-transform duration-200',
                    isActive && 'scale-110 stroke-[2.25]'
                  )}
                  aria-hidden="true"
                />
                {tab.isCart && cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-white shadow-xs">
                    {cartCount > 9 ? '9+' : cartCount}
                  </span>
                )}
                {/* Active indicator dot */}
                {isActive && (
                  <span className="absolute -bottom-1 h-1 w-3 rounded-full bg-primary" />
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}