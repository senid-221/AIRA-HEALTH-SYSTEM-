import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/src/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6CF6] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-[#121216] text-white hover:bg-[#23222b] shadow-sm',
        lavender:
          'bg-gradient-to-r from-[#8775FA] via-[#9D85FA] to-[#7C6CF6] text-white shadow-[0_10px_28px_rgba(124,108,246,0.32)] hover:brightness-105',
        glass:
          'aira-glass text-[#14131B] hover:bg-white/90',
        outline:
          'border border-[#E4DFF2] bg-white/75 text-[#14131B] hover:bg-white',
        ghost:
          'text-[#5D5A6C] hover:bg-white/60 hover:text-[#14131B]',
      },
      size: {
        default: 'h-11 px-5 py-2.5',
        sm: 'h-9 px-3.5 text-xs rounded-xl',
        lg: 'h-[52px] px-7 text-[15px]',
        icon: 'h-11 w-11 rounded-full p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
