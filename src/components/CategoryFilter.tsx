import React from 'react';
import {
  Sparkles,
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
} from 'lucide-react';
import { CATEGORIES } from '../data/products';
import { ProductCategory } from '../types';

interface CategoryFilterProps {
  selectedCategory: ProductCategory;
  onSelectCategory: (category: ProductCategory) => void;
  activeCountByCategory: Record<string, number>;
}

export const CategoryFilter: React.FC<CategoryFilterProps> = ({
  selectedCategory,
  onSelectCategory,
  activeCountByCategory,
}) => {
  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'Apple':
        return <Apple className="w-4 h-4" />;
      case 'Milk':
        return <Milk className="w-4 h-4" />;
      case 'Croissant':
        return <Croissant className="w-4 h-4" />;
      case 'Beef':
        return <Beef className="w-4 h-4" />;
      case 'Snowflake':
        return <Snowflake className="w-4 h-4" />;
      case 'Coffee':
        return <Coffee className="w-4 h-4" />;
      case 'Wheat':
        return <Wheat className="w-4 h-4" />;
      case 'Candy':
        return <Candy className="w-4 h-4" />;
      case 'UtensilsCrossed':
        return <UtensilsCrossed className="w-4 h-4" />;
      case 'SprayCan':
        return <SprayCan className="w-4 h-4" />;
      default:
        return <Sparkles className="w-4 h-4" />;
    }
  };

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 no-scrollbar select-none">
      {CATEGORIES.map((cat) => {
        const isSelected = selectedCategory === cat.id;
        const count = activeCountByCategory[cat.id] ?? 0;

        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory(cat.id as ProductCategory)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all duration-150 border ${
              isSelected
                ? 'bg-[#143628] text-[#FAF8F4] border-[#143628]'
                : 'bg-white hover:bg-[#F3EDE2] text-[#2C3630] border-[#E5DEC9]'
            }`}
          >
            <span className={isSelected ? 'text-[#E59220]' : 'text-[#1D4D39]'}>
              {getIcon(cat.icon)}
            </span>
            <span>{cat.label}</span>
            <span
              className={`text-[11px] tabular-nums ${
                isSelected ? 'text-[#C8D6CE]' : 'text-[#7A837C]'
              }`}
            >
              · {count}
            </span>
          </button>
        );
      })}
    </div>
  );
};
