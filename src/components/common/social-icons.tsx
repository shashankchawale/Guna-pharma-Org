import * as React from 'react';
import { brandConfig } from '@/lib/config';

export type SocialPlatform = 'instagram' | 'meta' | 'x' | 'facebook';

export interface SocialLinksConfig {
  instagram: string;
  meta: string;
  x: string;
  facebook: string;
}

export const DEFAULT_SOCIAL_LINKS: SocialLinksConfig = {
  instagram: brandConfig.social.instagram || 'https://www.instagram.com/curespheresglobal?knvt=MWQ3bzdkcGkzZTlzeg%3D%3D&utm_source=qr',
  meta: (brandConfig.social as Record<string, string>).meta || 'https://about.meta.com',
  x: (brandConfig.social as Record<string, string>).x || brandConfig.social.twitter || 'https://x.com/gunapharma',
  facebook: brandConfig.social.facebook || 'https://www.facebook.com/share/1Ej2Qk5Ftq/?mibextid=wwXIfr',
};

const STORAGE_KEY = 'guna_social_links';

/**
 * Resolves a raw user input (username, handle, or full URL) into a valid external redirect URL
 */
export function resolveSocialUrl(rawInput: string | undefined, platform: SocialPlatform): string {
  if (!rawInput) {
    return DEFAULT_SOCIAL_LINKS[platform] || '#';
  }

  const trimmed = rawInput.trim();
  if (!trimmed || trimmed === '#') {
    return '#';
  }

  // Already a full web URL
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  // Clean @, /, or leading spaces
  const clean = trimmed.replace(/^[@/\s]+/, '');
  if (!clean) return '#';

  switch (platform) {
    case 'instagram':
      return `https://www.instagram.com/${clean}`;
    case 'facebook':
      return `https://www.facebook.com/${clean}`;
    case 'x':
      return `https://x.com/${clean}`;
    case 'meta':
      if (clean.includes('.')) {
        return `https://${clean}`;
      }
      return `https://www.facebook.com/${clean}`;
    default:
      return `https://${clean}`;
  }
}

/**
 * React hook to get and subscribe to live social media links
 */
export function useSocialLinks(): SocialLinksConfig {
  const [links, setLinks] = React.useState<SocialLinksConfig>(DEFAULT_SOCIAL_LINKS);

  React.useEffect(() => {
    const loadLinks = () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          const instagramLink =
            !parsed.instagram || parsed.instagram.includes('gunapharma')
              ? DEFAULT_SOCIAL_LINKS.instagram
              : parsed.instagram;
          const facebookLink =
            !parsed.facebook || parsed.facebook.includes('gunapharma')
              ? DEFAULT_SOCIAL_LINKS.facebook
              : parsed.facebook;
          setLinks({
            instagram: instagramLink,
            meta: parsed.meta || DEFAULT_SOCIAL_LINKS.meta,
            x: parsed.x || DEFAULT_SOCIAL_LINKS.x,
            facebook: facebookLink,
          });
          return;
        }
      } catch {
        // Fallback to default
      }
      setLinks(DEFAULT_SOCIAL_LINKS);
    };

    loadLinks();

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        loadLinks();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('guna_social_links_updated', loadLinks);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('guna_social_links_updated', loadLinks);
    };
  }, []);

  return links;
}

/**
 * Saves updated social links in localStorage and dispatches event
 */
export function saveSocialLinks(newLinks: Partial<SocialLinksConfig>) {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    const existing = current ? JSON.parse(current) : DEFAULT_SOCIAL_LINKS;
    const updated = { ...existing, ...newLinks };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('guna_social_links_updated'));
    return true;
  } catch {
    return false;
  }
}

// ----------------------------------------------------------------------
// SVG Brand Icons (Pixel-perfect official vectors)
// ----------------------------------------------------------------------

export function InstagramIcon({ className = 'h-5 w-5', ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  );
}

export function MetaIcon({ className = 'h-5 w-5', ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z" />
    </svg>
  );
}

export function XIcon({ className = 'h-4.5 w-4.5', ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  );
}

export function FacebookIcon({ className = 'h-5 w-5', ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}
