import { useEffect, useMemo, useState } from 'react';
import { Globe } from 'lucide-react';

interface FaviconProps {
  src?: string | null;
  url: string;
  size?: number;
  className?: string;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

function getRootDomain(hostname: string): string {
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length <= 2) return hostname;
  // Trata domínios como .com.br, .co.uk, etc.
  const lastTwo = parts.slice(-2).join('.');
  if (['com.br', 'org.br', 'net.br', 'gov.br', 'co.uk', 'com.au'].includes(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

export function Favicon({ src, url, size = 20, className = '' }: FaviconProps) {
  const candidates = useMemo(() => {
    const list: string[] = [];
    if (src && /^https?:\/\//i.test(src)) {
      list.push(src);
    } else if (src && src.startsWith('data:image/')) {
      list.push(src);
    }
    const hostname = getHostname(url);
    if (hostname) {
      const rootDomain = getRootDomain(hostname);
      list.push(`https://${hostname}/favicon.ico`);
      if (rootDomain !== hostname) {
        list.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(rootDomain)}&sz=64`);
      }
      list.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64`);
    }
    return Array.from(new Set(list));
  }, [src, url]);

  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [candidates]);

  const currentSrc = candidates[index];

  if (!currentSrc) {
    return (
      <span
        style={{ width: size, height: size }}
        className={`zp-elevated zp-border zp-text-muted flex shrink-0 items-center justify-center rounded border ${className}`}
      >
        <Globe className="h-3 w-3" />
      </span>
    );
  }

  return (
    <img
      src={currentSrc}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      onError={() => setIndex((i) => i + 1)}
      className={`shrink-0 rounded object-contain ${className}`}
    />
  );
}
