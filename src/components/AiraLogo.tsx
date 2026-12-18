import React, { useId } from 'react';
import { cn } from '@/src/lib/utils';

interface AiraLogoProps {
  /** Rendered size in pixels (the mark is square). */
  size?: number;
  className?: string;
  /** Accessible label; pass null to render it as a purely decorative mark. */
  title?: string | null;
}

/**
 * AIRA Health logo mark.
 *
 * A gradient squircle holding a bold "A" whose crossbar is a heartbeat pulse —
 * clinical trust plus the intelligent, always-listening assistant behind it.
 */
export function AiraLogo({ size = 40, className, title = 'AIRA Health' }: AiraLogoProps) {
  const gradientId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={title ? 'img' : 'presentation'}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="40" y1="40" x2="472" y2="472" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8B7BFA" />
          <stop offset="0.52" stopColor="#A88CF8" />
          <stop offset="1" stopColor="#E7A8EC" />
        </linearGradient>
      </defs>
      <rect x="24" y="24" width="464" height="464" rx="140" fill={`url(#${gradientId})`} />
      <path
        d="M150 388 L256 138 L362 388"
        stroke="#FFFFFF"
        strokeWidth="34"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M202 300 H234 L252 262 L272 330 L292 296 H312"
        stroke="#FFFFFF"
        strokeWidth="28"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
