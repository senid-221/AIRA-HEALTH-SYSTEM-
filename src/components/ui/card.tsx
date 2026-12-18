import * as React from 'react';
import { cn } from '@/src/lib/utils';

export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('aira-glass rounded-[22px] text-[#14131B]', className)}
      {...props}
    />
  ),
);
Card.displayName = 'Card';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'flex h-12 w-full rounded-2xl border border-[#E5DFF3] bg-white/85 px-4 py-2 text-sm text-[#14131B] placeholder:text-[#9692A6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8775FA] focus-visible:border-transparent disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';
