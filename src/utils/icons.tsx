import React from 'react';
import {
  Anchor,
  Axe,
  Backpack,
  BookOpen,
  Briefcase,
  Coins,
  Crown,
  Droplets,
  Flame,
  FlaskConical,
  Gem,
  HeartPulse,
  KeyRound,
  Lamp,
  Link2,
  Package,
  ScrollText,
  Shield,
  ShieldAlert,
  Shirt,
  Sparkles,
  Sword,
  Swords,
  Target,
  Tent,
  Utensils,
  Wand2,
  Wrench,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  sword: Sword,
  swords: Swords,
  axe: Axe,
  bow: Target,
  target: Target,
  wand: Wand2,
  shield: Shield,
  'shield-alert': ShieldAlert,
  shirt: Shirt,
  crown: Crown,
  flask: FlaskConical,
  droplets: Droplets,
  flame: Flame,
  utensils: Utensils,
  link: Link2,
  anchor: Anchor,
  lamp: Lamp,
  tent: Tent,
  wrench: Wrench,
  key: KeyRound,
  'heart-pulse': HeartPulse,
  book: BookOpen,
  sparkles: Sparkles,
  scroll: ScrollText,
  gem: Gem,
  coins: Coins,
  backpack: Backpack,
  briefcase: Briefcase,
  package: Package,
};

export const AVAILABLE_ICON_KEYS = Object.keys(ICON_MAP);

export function ItemIcon({
  name,
  size = 20,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const IconComp = ICON_MAP[name] ?? Package;
  return <IconComp size={size} className={className} />;
}
