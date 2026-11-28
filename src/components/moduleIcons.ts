import {
  BookOpen,
  Calculator,
  FileText,
  GraduationCap,
  Package,
  Receipt,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { ModuleId } from '../../shared/types';

export const MODULE_ICON_MAP: Record<ModuleId, LucideIcon> = {
  billing: Receipt,
  calculator: Calculator,
  inventory: Package,
  khatabook: BookOpen,
  site_materials: Wrench,
  field_invoice: FileText,
  staff_learning: GraduationCap,
};
