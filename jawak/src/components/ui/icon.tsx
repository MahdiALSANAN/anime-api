import {
  Activity, AlertTriangle, Armchair, Baby, BedDouble, Bell, Bike, Building2, CakeSlice, Calendar, Camera, Car, Castle,
  Check, ChevronDown, ChevronLeft, CircleDot, Clapperboard, Clock, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain,
  CloudSnow, CloudSun, Coffee, Compass, Droplets, Dumbbell, ExternalLink, Eye, FerrisWheel, Filter, Flag, Flame, Flower2,
  Footprints, Gamepad2, Gauge, Globe, Heart, Home, Hotel, House, Info, KeyRound, Landmark, Layers, Leaf, List, LocateFixed,
  Map, MapPin, Moon, Mountain, MountainSnow, Navigation, Palmtree, Route, Sailboat, Scroll, Search, Settings, ShieldCheck,
  ShoppingBag, Sparkles, Star, Store, Sun, Sunrise, Sunset, Tent, TentTree, Thermometer, Trees, Umbrella, Users, UsersRound,
  UtensilsCrossed, Wallet, Waves, Wind, type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Activity, AlertTriangle, Armchair, Baby, BedDouble, Bell, Bike, Building2, CakeSlice, Calendar, Camera, Car, Castle,
  Check, ChevronDown, ChevronLeft, CircleDot, Clapperboard, Clock, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain,
  CloudSnow, CloudSun, Coffee, Compass, Droplets, Dumbbell, ExternalLink, Eye, FerrisWheel, Filter, Flag, Flame, Flower2,
  Footprints, Gamepad2, Gauge, Globe, Heart, Home, Hotel, House, Info, KeyRound, Landmark, Layers, Leaf, List, LocateFixed,
  Map, MapPin, Moon, Mountain, MountainSnow, Navigation, Palmtree, Route, Sailboat, Scroll, Search, Settings, ShieldCheck,
  ShoppingBag, Sparkles, Star, Store, Sun, Sunrise, Sunset, Tent, TentTree, Thermometer, Trees, Umbrella, Users, UsersRound,
  UtensilsCrossed, Wallet, Waves, Wind,
};

/** Render a lucide icon by name (names come from data: categories, activities, messages). */
export function Icon({ name, className, strokeWidth = 1.8 }: { name: string; className?: string; strokeWidth?: number }) {
  const C = ICONS[name] ?? CircleDot;
  return <C className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
