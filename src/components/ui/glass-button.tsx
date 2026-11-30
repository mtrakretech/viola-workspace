import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import './glass-button.css';

export const glassButtonVariants = cva('glass-surface glass-button', {
  variants: {
    size: {
      default: 'text-base font-medium',
      sm: 'text-sm font-medium',
      lg: 'text-lg font-medium',
      icon: 'size-11',
    },
  },
  defaultVariants: { size: 'default' },
});

const glassButtonTextVariants = cva('glass-button-text', {
  variants: {
    size: {
      default: 'px-6 py-3.5',
      sm: 'px-4 py-2',
      lg: 'px-8 py-4',
      icon: 'flex size-full items-center justify-center',
    },
  },
  defaultVariants: { size: 'default' },
});

export interface GlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof glassButtonVariants> {
  contentClassName?: string;
}

export const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(
  ({ className, children, size, contentClassName, type = 'button', ...props }, ref) => (
    <span className={['glass-button-wrap', className].filter(Boolean).join(' ')}>
      <button className={glassButtonVariants({ size })} ref={ref} type={type} {...props}>
        <span className={glassButtonTextVariants({ size, className: contentClassName })}>{children}</span>
      </button>
      <span className="glass-button-shadow" aria-hidden="true" />
    </span>
  ),
);
GlassButton.displayName = 'GlassButton';

export default GlassButton;
