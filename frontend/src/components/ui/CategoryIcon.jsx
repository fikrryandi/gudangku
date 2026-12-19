import React from 'react';
import {
  PenTool, HardHat, Sparkles, Cpu, Package, Wrench, Coffee,
  Shield, Printer, Box, Layers, Folder, Lightbulb,
  Truck, ClipboardList, HeartPulse
} from 'lucide-react';

export const CATEGORY_ICONS = {
  PenTool,
  HardHat,
  Sparkles,
  Cpu,
  Package,
  Wrench,
  Coffee,
  Shield,
  Printer,
  Box,
  Layers,
  Folder,
  Lightbulb,
  Truck,
  ClipboardList,
  HeartPulse
};

export function CategoryIcon({ name, className = 'w-4 h-4', style }) {
  const Icon = CATEGORY_ICONS[name] || Package;
  return <Icon className={className} style={style} />;
}
