import React from 'react';
import { getInitials } from '../utils/format';

interface AvatarProps {
  name?: string;
  color?: string;
  url?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
  xl: 'w-16 h-16 text-lg',
};

export const Avatar: React.FC<AvatarProps> = ({
  name = 'User',
  color = '#6366f1',
  url,
  size = 'md',
  className = '',
}) => {
  if (url) {
    return (
      <img
        src={url}
        alt={name}
        className={`rounded-full object-cover shrink-0 ring-2 ring-white dark:ring-slate-900 ${SIZE_CLASSES[size]} ${className}`}
      />
    );
  }

  return (
    <div
      title={name}
      style={{ backgroundColor: color }}
      className={`rounded-full flex items-center justify-center font-semibold text-white shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
};
