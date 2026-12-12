import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Drama,
  Flame,
  LogOut,
  MapPin,
  Menu,
  Minus,
  Music2,
  Plus,
  Presentation,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  Trophy,
  Users,
  X,
} from 'lucide-react';

function wrapIcon(IconComponent) {
  return function StyledIcon({ className = 'h-4 w-4', ...props }) {
    return <IconComponent strokeWidth={1.5} aria-hidden="true" className={className} {...props} />;
  };
}

export const TicketIcon = wrapIcon(Ticket);
export const CalendarIcon = wrapIcon(Calendar);
export const MapPinIcon = wrapIcon(MapPin);
export const SearchIcon = wrapIcon(Search);
export const SlidersIcon = wrapIcon(SlidersHorizontal);
export const XIcon = wrapIcon(X);
export const MenuIcon = wrapIcon(Menu);
export const SparklesIcon = wrapIcon(Sparkles);
export const ShieldCheckIcon = wrapIcon(ShieldCheck);
export const PlusIcon = wrapIcon(Plus);
export const MinusIcon = wrapIcon(Minus);
export const CheckCircleIcon = wrapIcon(CheckCircle2);
export const AlertCircleIcon = wrapIcon(AlertCircle);
export const MusicIcon = wrapIcon(Music2);
export const TrophyIcon = wrapIcon(Trophy);
export const PresentationIcon = wrapIcon(Presentation);
export const DramaIcon = wrapIcon(Drama);
export const LogOutIcon = wrapIcon(LogOut);
export const UsersIcon = wrapIcon(Users);
export const ChevronDownIcon = wrapIcon(ChevronDown);
export const ChevronLeftIcon = wrapIcon(ChevronLeft);
export const ChevronRightIcon = wrapIcon(ChevronRight);
export const ClockIcon = wrapIcon(Clock);
export const ArrowUpRightIcon = wrapIcon(ArrowUpRight);
export const ArrowRightIcon = wrapIcon(ArrowRight);
export const FlameIcon = wrapIcon(Flame);
