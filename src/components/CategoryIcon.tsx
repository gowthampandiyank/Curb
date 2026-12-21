import React from 'react';
import {
  Briefcase,
  Home,
  Landmark,
  MoreHorizontal,
  PiggyBank,
  ShoppingBag,
  Train,
  Utensils,
  Wallet,
  Zap,
  CreditCard,
} from 'lucide-react';
import type { AccentColor, AccountType, CategoryName } from '../types';
import { CATEGORY_META } from '../types';

export const CategoryIcon: React.FC<{
  category: CategoryName;
  size?: 'sm' | 'md';
}> = ({ category, size = 'md' }) => {
  const meta = CATEGORY_META[category] || CATEGORY_META.Misc;
  const dim = size === 'sm' ? 'h-8 w-8 rounded-xl' : 'h-10 w-10 rounded-[14px]';
  const iconCls = size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';

  const renderGlyph = () => {
    switch (category) {
      case 'Rent':
        return <Home className={iconCls} />;
      case 'Food':
        return <Utensils className={iconCls} />;
      case 'Bills':
        return <Zap className={iconCls} />;
      case 'Travel':
        return <Train className={iconCls} />;
      case 'Shopping':
        return <ShoppingBag className={iconCls} />;
      case 'Salary':
        return <Briefcase className={iconCls} />;
      default:
        return <MoreHorizontal className={iconCls} />;
    }
  };

  return (
    <div
      className={`${dim} flex shrink-0 items-center justify-center`}
      style={{ backgroundColor: meta.bg, color: meta.text }}
    >
      {renderGlyph()}
    </div>
  );
};

export const AccountIcon: React.FC<{
  type: AccountType;
  color: AccentColor;
  size?: 'sm' | 'md';
}> = ({ type, color, size = 'md' }) => {
  const colorMap: Record<AccentColor, { bg: string; text: string }> = {
    lavender: { bg: 'rgba(196, 181, 253, 0.16)', text: '#C4B5FD' },
    yellow: { bg: 'rgba(253, 224, 71, 0.15)', text: '#FDE047' },
    mint: { bg: 'rgba(110, 231, 183, 0.15)', text: '#6EE7B7' },
    sky: { bg: 'rgba(125, 211, 252, 0.15)', text: '#7DD3FC' },
  };
  const palette = colorMap[color] || colorMap.lavender;
  const dim = size === 'sm' ? 'h-8 w-8 rounded-xl' : 'h-10 w-10 rounded-[14px]';
  const iconCls = size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';

  const renderGlyph = () => {
    switch (type) {
      case 'savings':
        return <PiggyBank className={iconCls} />;
      case 'cash_upi':
        return <Wallet className={iconCls} />;
      case 'card':
        return <CreditCard className={iconCls} />;
      default:
        return <Landmark className={iconCls} />;
    }
  };

  return (
    <div
      className={`${dim} flex shrink-0 items-center justify-center`}
      style={{ backgroundColor: palette.bg, color: palette.text }}
    >
      {renderGlyph()}
    </div>
  );
};
