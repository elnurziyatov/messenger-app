import React from 'react';
import { getInitials, getAvatarColor } from '../../utils/helpers';

const Avatar = ({
  src,
  name,
  color,
  size = 'md',
  isOnline,
  isSaved,
  className = '',
  onClick,
}) => {
  const sizes = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-9 h-9 text-sm',
    md: 'w-11 h-11 text-base',
    lg: 'w-14 h-14 text-lg',
    xl: 'w-20 h-20 text-2xl',
    '2xl': 'w-28 h-28 text-3xl',
  };

  const onlineSizes = {
    xs: 'w-2 h-2 border',
    sm: 'w-2.5 h-2.5 border',
    md: 'w-3 h-3 border-2',
    lg: 'w-3.5 h-3.5 border-2',
    xl: 'w-4 h-4 border-2',
    '2xl': 'w-5 h-5 border-2',
  };

  const avatarColor = color || getAvatarColor(name);

  return (
    <div className={`relative flex-shrink-0 ${onClick ? 'cursor-pointer' : ''} ${className}`} onClick={onClick}>
      <div
        className={`${sizes[size]} rounded-full overflow-hidden flex items-center justify-center font-semibold select-none`}
        style={!src ? { background: `linear-gradient(135deg, ${avatarColor}, ${avatarColor}cc)` } : {}}
      >
        {src ? (
          <img
            src={src}
            alt={name}
            className="w-full h-full object-cover"
            onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
          />
        ) : null}
        <span
          className="w-full h-full flex items-center justify-center text-white"
          style={src ? { display: 'none' } : {}}
        >
          {isSaved ? (
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-1/2 h-1/2">
              <path d="M5 4a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 20V4z"/>
            </svg>
          ) : (
            getInitials(name)
          )}
        </span>
      </div>

      {isOnline !== undefined && (
        <span
          className={`absolute bottom-0 right-0 ${onlineSizes[size]} rounded-full border-[#0e0e17] ${
            isOnline ? 'bg-green-500' : 'bg-gray-600'
          }`}
        />
      )}
    </div>
  );
};

export default Avatar;
