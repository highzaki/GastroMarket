import React, { useState } from 'react';
import {
  Apple,
  Milk,
  Croissant,
  Beef,
  Snowflake,
  Coffee,
  Wheat,
  Candy,
  UtensilsCrossed,
  SprayCan,
  Sparkles,
} from 'lucide-react';
import { Product, ProductCategory } from '../types';

interface ProductArtworkProps {
  product: Product;
  variant?: 'card' | 'detail' | 'thumb';
  className?: string;
}

const CATEGORY_VISUALS: Record<
  ProductCategory,
  {
    bgStyle: string;
    ringClass: string;
    accentClass: string;
    motifColor: string;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  all: {
    bgStyle: 'bg-gradient-to-br from-[#F7F3EA] via-[#F2ECE0] to-[#E9E2D3]',
    ringClass: 'border-[#DED4C1]',
    accentClass: 'text-[#143628]',
    motifColor: '#143628',
    label: 'ГастроМаркет',
    Icon: Sparkles,
  },
  vegetables: {
    bgStyle: 'bg-gradient-to-br from-[#F4F6EE] via-[#ECF2E3] to-[#E4ECD9]',
    ringClass: 'border-[#CDD9BF]',
    accentClass: 'text-[#1D4D39]',
    motifColor: '#1D4D39',
    label: 'Свежий урожай',
    Icon: Apple,
  },
  dairy: {
    bgStyle: 'bg-gradient-to-br from-[#FAF6EC] via-[#F5EEDB] to-[#EDE2C9]',
    ringClass: 'border-[#E0D2B4]',
    accentClass: 'text-[#B45309]',
    motifColor: '#B45309',
    label: 'Фермерская лавка',
    Icon: Milk,
  },
  bakery: {
    bgStyle: 'bg-gradient-to-br from-[#FAF3EA] via-[#F4E6D3] to-[#EBD7BE]',
    ringClass: 'border-[#DFC6A6]',
    accentClass: 'text-[#9A3412]',
    motifColor: '#9A3412',
    label: 'Ремесленная пекарня',
    Icon: Croissant,
  },
  meat: {
    bgStyle: 'bg-gradient-to-br from-[#F9F1EE] via-[#F3E4DF] to-[#EBD6CF]',
    ringClass: 'border-[#DFC2B8]',
    accentClass: 'text-[#881337]',
    motifColor: '#881337',
    label: 'Мясная лавка',
    Icon: Beef,
  },
  frozen: {
    bgStyle: 'bg-gradient-to-br from-[#F2F6F7] via-[#E5EEF0] to-[#D8E5E8]',
    ringClass: 'border-[#C5D8DD]',
    accentClass: 'text-[#0F4C5C]',
    motifColor: '#0F4C5C',
    label: 'Шоковая заморозка',
    Icon: Snowflake,
  },
  drinks: {
    bgStyle: 'bg-gradient-to-br from-[#F3F6F1] via-[#E6EFE4] to-[#DAE7D7]',
    ringClass: 'border-[#C4D8C2]',
    accentClass: 'text-[#143628]',
    motifColor: '#143628',
    label: 'Напитки и фреши',
    Icon: Coffee,
  },
  pantry: {
    bgStyle: 'bg-gradient-to-br from-[#FAF5EB] via-[#F3E9D4] to-[#E9DBC0]',
    ringClass: 'border-[#DFCDA9]',
    accentClass: 'text-[#92400E]',
    motifColor: '#92400E',
    label: 'Бакалея и зерно',
    Icon: Wheat,
  },
  sweets: {
    bgStyle: 'bg-gradient-to-br from-[#FAF2EE] via-[#F4E4DC] to-[#ECD5CA]',
    ringClass: 'border-[#E0C2B5]',
    accentClass: 'text-[#9D174D]',
    motifColor: '#9D174D',
    label: 'Десерты и мёд',
    Icon: Candy,
  },
  prepared: {
    bgStyle: 'bg-gradient-to-br from-[#F4F6EE] via-[#F2ECE0] to-[#EAE0CA]',
    ringClass: 'border-[#D7CEB6]',
    accentClass: 'text-[#143628]',
    motifColor: '#143628',
    label: 'Кухня ГастроМаркет',
    Icon: UtensilsCrossed,
  },
  household: {
    bgStyle: 'bg-gradient-to-br from-[#F3F4F1] via-[#E9ECE6] to-[#DFE4DC]',
    ringClass: 'border-[#CDD4C8]',
    accentClass: 'text-[#374151]',
    motifColor: '#374151',
    label: 'Эко-уход для дома',
    Icon: SprayCan,
  },
};

function renderProductMotif(productId: string, color: string) {
  switch (productId) {
    case 'prod-19': // Руккола и шпинат
      return (
        <g stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M90 120 C88 84, 72 58, 56 44 C76 44, 96 62, 102 92" fill={color} fillOpacity="0.12" />
          <path d="M114 122 C118 82, 136 52, 162 40 C158 68, 138 92, 120 108" fill={color} fillOpacity="0.18" />
          <path d="M104 126 C104 92, 106 60, 108 32 C120 58, 118 92, 112 126" fill={color} fillOpacity="0.1" />
        </g>
      );
    case 'prod-20': // Картофель
      return (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <ellipse cx="92" cy="92" rx="32" ry="22" transform="rotate(-12 92 92)" fill={color} fillOpacity="0.14" />
          <ellipse cx="142" cy="88" rx="28" ry="20" transform="rotate(14 142 88)" fill={color} fillOpacity="0.1" />
          <ellipse cx="118" cy="112" rx="24" ry="16" fill={color} fillOpacity="0.16" />
          <circle cx="84" cy="88" r="1.5" fill={color} />
          <circle cx="148" cy="84" r="1.5" fill={color} />
        </g>
      );
    case 'prod-21': // Лимоны
      return (
        <g stroke="#B45309" strokeWidth="1.5" fill="none">
          <path d="M72 86 C72 66, 94 56, 118 60 C138 64, 150 78, 146 94 C140 112, 112 116, 86 108 C76 104, 72 95, 72 86 Z" fill="#E59220" fillOpacity="0.24" />
          <circle cx="148" cy="100" r="24" fill="#E59220" fillOpacity="0.16" />
          <circle cx="148" cy="100" r="17" strokeDasharray="3 3" />
          <path d="M118 58 C126 42, 144 38, 154 44 C142 54, 130 58, 118 58 Z" fill="#143628" fillOpacity="0.25" stroke="#143628" />
        </g>
      );
    case 'prod-25': // Моцарелла мини
      return (
        <g stroke={color} strokeWidth="1.4" fill="none">
          <path d="M62 84 C62 112, 86 126, 120 126 C154 126, 178 112, 178 84 Z" fill="#FFFFFF" fillOpacity="0.7" />
          <circle cx="96" cy="82" r="14" fill="#FAF8F4" />
          <circle cx="122" cy="76" r="15" fill="#FAF8F4" />
          <circle cx="144" cy="84" r="13" fill="#FAF8F4" />
          <path d="M112 58 C118 46, 132 46, 136 58" stroke="#1D4D39" />
        </g>
      );
    case 'prod-27': // Булочки Бриошь
      return (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <path d="M72 98 C72 72, 92 60, 118 60 C144 60, 164 72, 164 98 Z" fill="#E59220" fillOpacity="0.22" />
          <rect x="68" y="98" width="100" height="14" rx="7" fill="#E59220" fillOpacity="0.14" />
          <circle cx="102" cy="74" r="1.5" fill={color} />
          <circle cx="118" cy="70" r="1.5" fill={color} />
          <circle cx="134" cy="75" r="1.5" fill={color} />
          <circle cx="112" cy="80" r="1.5" fill={color} />
        </g>
      );
    case 'prod-29': // Фарш / Мясо
      return (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <rect x="68" y="64" width="104" height="58" rx="14" fill={color} fillOpacity="0.1" />
          <path d="M84 84 C98 76, 116 92, 134 82 C146 76, 156 84, 156 96" strokeDasharray="4 3" />
          <path d="M84 102 C102 96, 122 108, 148 100" />
        </g>
      );
    case 'prod-30': // Креветки королевские
      return (
        <g stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d="M148 64 C112 52, 80 74, 86 102 C90 116, 108 118, 118 106 C122 100, 116 92, 108 94" fill="#D97706" fillOpacity="0.18" />
          <path d="M158 84 C128 76, 104 94, 110 116 C114 126, 130 126, 136 116" fill="#D97706" fillOpacity="0.12" />
          <path d="M148 64 L166 54 M148 64 L168 68" />
        </g>
      );
    case 'prod-32': // Пельмени сибирские
      return (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <path d="M74 96 C74 74, 96 66, 108 82 C112 88, 108 102, 92 104 C80 106, 74 102, 74 96 Z" fill="#FAF8F4" />
          <path d="M110 88 C114 66, 138 62, 148 80 C152 88, 144 102, 126 102 C116 102, 108 96, 110 88 Z" fill="#FAF8F4" />
          <path d="M96 108 C100 90, 126 88, 134 104 C138 114, 126 122, 108 120 C98 118, 94 114, 96 108 Z" fill={color} fillOpacity="0.1" />
        </g>
      );
    case 'prod-33': // Пломбир
      return (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <path d="M96 86 L144 86 L136 128 L104 128 Z" fill="#E59220" fillOpacity="0.2" />
          <path d="M100 78 C100 62, 114 54, 122 58 C132 54, 142 66, 140 80 Z" fill="#FFFFFF" fillOpacity="0.85" />
          <path d="M102 98 L138 98 M104 112 L136 112" strokeOpacity="0.5" />
        </g>
      );
    case 'prod-34': // Брокколи и цветная капуста
      return (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <circle cx="96" cy="76" r="18" fill="#1D4D39" fillOpacity="0.22" />
          <circle cx="120" cy="68" r="20" fill="#1D4D39" fillOpacity="0.26" />
          <circle cx="144" cy="78" r="16" fill="#1D4D39" fillOpacity="0.18" />
          <path d="M108 90 L108 122 L130 122 L130 90" fill="#1D4D39" fillOpacity="0.12" />
        </g>
      );
    case 'prod-35': // Клюквенный морс
    case 'prod-36': // Комбуча
    case 'prod-37': // Горная вода
      return (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <rect x="104" y="42" width="32" height="12" rx="3" fill={color} fillOpacity="0.18" />
          <path d="M106 54 L94 74 L94 126 C94 130, 98 132, 102 132 L138 132 C142 132, 146 130, 146 126 L146 74 L134 54 Z" fill={color} fillOpacity="0.12" />
          <path d="M96 92 C110 86, 130 98, 144 90" />
          <circle cx="114" cy="108" r="3" fill={color} fillOpacity="0.35" />
          <circle cx="128" cy="116" r="2.5" fill={color} fillOpacity="0.35" />
        </g>
      );
    case 'prod-39': // Рис
    case 'prod-40': // Гречка
    case 'prod-41': // Песто
      return (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <path d="M74 86 C74 114, 96 128, 120 128 C144 128, 166 114, 166 86 Z" fill={color} fillOpacity="0.14" />
          <path d="M84 86 C96 70, 144 70, 156 86" fill={color} fillOpacity="0.1" />
          <path d="M114 68 C118 54, 132 48, 138 56" stroke="#143628" />
        </g>
      );
    case 'prod-44': // Овсяное печенье
    case 'prod-45': // Тирамису
      return (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <circle cx="104" cy="92" r="24" fill="#D97706" fillOpacity="0.18" />
          <circle cx="136" cy="88" r="22" fill="#D97706" fillOpacity="0.14" />
          <circle cx="98" cy="86" r="2.5" fill={color} />
          <circle cx="112" cy="98" r="2" fill={color} />
          <circle cx="142" cy="84" r="2.5" fill={color} />
        </g>
      );
    case 'prod-46': // Карбонара
    case 'prod-47': // Цезарь
      return (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <ellipse cx="120" cy="98" rx="48" ry="22" fill="#FFFFFF" fillOpacity="0.7" />
          <path d="M84 94 C98 78, 142 78, 156 94" stroke="#D97706" />
          <path d="M92 98 C108 86, 132 86, 148 98" stroke="#143628" />
        </g>
      );
    default:
      return null;
  }
}

export const ProductArtwork: React.FC<ProductArtworkProps> = ({
  product,
  variant = 'card',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const visual = CATEGORY_VISUALS[product.category] || CATEGORY_VISUALS.all;
  const IconComponent = visual.Icon;

  if (product.image && !imgFailed) {
    return (
      <img
        src={product.image}
        alt={product.name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  if (variant === 'thumb') {
    return (
      <div
        className={`w-full h-full flex items-center justify-center ${visual.bgStyle} ${visual.accentClass} ${className}`}
        aria-label={product.name}
      >
        <IconComponent className="w-5 h-5 opacity-85" />
      </div>
    );
  }

  const customMotif = renderProductMotif(product.id, visual.motifColor);

  return (
    <div
      className={`w-full h-full relative flex flex-col items-center justify-center p-4 text-center select-none overflow-hidden ${visual.bgStyle} ${className}`}
      aria-label={product.name}
    >
      {/* Botanical & culinary illustration layer */}
      <svg
        viewBox="0 0 240 180"
        fill="none"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <circle cx="28" cy="26" r="46" stroke={visual.motifColor} strokeWidth="1" opacity="0.14" />
        <circle cx="218" cy="154" r="56" stroke={visual.motifColor} strokeWidth="1" opacity="0.14" />
        <path
          d="M14 152 C 52 126, 72 96, 108 86"
          stroke={visual.motifColor}
          strokeWidth="1.2"
          strokeDasharray="3 4"
          opacity="0.16"
        />
        <path
          d="M150 26 C 176 46, 198 52, 224 44"
          stroke={visual.motifColor}
          strokeWidth="1.2"
          opacity="0.16"
        />
        {customMotif}
      </svg>

      {!customMotif && (
        <div
          className={`relative rounded-2xl bg-[#FAF8F4]/90 border ${visual.ringClass} flex items-center justify-center ${
            variant === 'detail' ? 'w-20 h-20 mb-3' : 'w-14 h-14 mb-2.5'
          } ${visual.accentClass}`}
        >
          <IconComponent className={variant === 'detail' ? 'w-9 h-9' : 'w-6 h-6'} />
        </div>
      )}

      <div
        className={`relative ${
          customMotif
            ? 'mt-auto self-start text-left max-w-[72%]'
            : ''
        }`}
      >
        <div className="text-[11px] font-serif italic font-semibold text-[#1C241E] line-clamp-1">
          {visual.label}
        </div>
        <div className="text-[10px] text-[#5C665F] mt-0.5 line-clamp-1">
          {product.origin}
        </div>
      </div>
    </div>
  );
};
