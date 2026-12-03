import { cn } from '@/lib/utils';

interface AvatarProps {
  name: string;
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  title?: string;
}

const sizes = {
  xs: 'h-5 w-5 text-[10px]',
  sm: 'h-6 w-6 text-[11px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-12 w-12 text-base',
};

export function Avatar({ name, color, size = 'sm', className, title }: AvatarProps) {
  return (
    <span
      title={title ?? name}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white',
        sizes[size],
        className,
      )}
      style={{ background: color }}
    >
      {name.slice(0, 1).toLocaleUpperCase('tr-TR')}
    </span>
  );
}
