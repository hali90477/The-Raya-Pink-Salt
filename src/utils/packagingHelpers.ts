import type {
  PackagingImageItem,
  PackagingImageView,
  PackagingSizeRule,
  ProductPackagingItem,
} from '../types/raya';
import { parseWeightKgFromLabel } from './shippingCalculator';

export type PackagingType = 'retail' | 'bulk' | 'custom';

export function getDefaultMoqForPackagingType(packagingType: PackagingType): number {
  return packagingType === 'bulk' ? 10 : 500;
}

export function getDefaultMoqUnitForPackagingType(
  packagingType: PackagingType,
  packagingName = ''
): string {
  const lower = packagingName.toLowerCase();
  if (packagingType === 'bulk') {
    if (lower.includes('fibc') || lower.includes('tote') || lower.includes('jumbo')) return 'totes';
    if (lower.includes('pail') || lower.includes('bucket')) return 'pails';
    return 'bags';
  }
  if (lower.includes('jar')) return 'jars';
  if (lower.includes('shaker') || lower.includes('bottle') || lower.includes('grinder')) return 'bottles';
  if (lower.includes('tin')) return 'tins';
  return 'packets';
}

export function resolvePackagingSelection(
  pkg: ProductPackagingItem,
  selectedSizeLabel?: string
): {
  activeSizeLabel: string;
  moq: number;
  moqUnit: string;
  unitWeightKg: number;
  unitPriceUsd?: number;
} {
  const sizes = pkg.weightsAvailable && pkg.weightsAvailable.length > 0
    ? pkg.weightsAvailable
    : [pkg.defaultWeight || 'Standard'];
  const activeSizeLabel =
    selectedSizeLabel && sizes.includes(selectedSizeLabel)
      ? selectedSizeLabel
      : pkg.defaultWeight && sizes.includes(pkg.defaultWeight)
      ? pkg.defaultWeight
      : sizes[0];

  const sizeRule: PackagingSizeRule | undefined = (pkg.moqBySize || []).find(
    (s) => s.sizeLabel.toLowerCase() === activeSizeLabel.toLowerCase()
  );

  const fallbackMoq = getDefaultMoqForPackagingType(pkg.packagingType);
  const moq = sizeRule && sizeRule.moq > 0
    ? sizeRule.moq
    : pkg.moq > 0
    ? pkg.moq
    : fallbackMoq;

  const moqUnit = pkg.moqUnit || getDefaultMoqUnitForPackagingType(pkg.packagingType, pkg.name);
  const unitWeightKg =
    sizeRule && sizeRule.weightKg > 0
      ? sizeRule.weightKg
      : pkg.weightKg > 0
      ? pkg.weightKg
      : parseWeightKgFromLabel(activeSizeLabel, pkg.packagingType === 'bulk' ? 25 : 0.5);

  const unitPriceUsd =
    sizeRule?.unitPriceUsd !== undefined ? sizeRule.unitPriceUsd : pkg.unitPriceUsd;

  return {
    activeSizeLabel,
    moq,
    moqUnit,
    unitWeightKg,
    unitPriceUsd,
  };
}

export interface ResolvedGallerySlot {
  view: PackagingImageView;
  label: string;
  image: PackagingImageItem | null;
}

const VIEW_ORDER: { view: PackagingImageView; label: string }[] = [
  { view: 'front', label: 'Front View' },
  { view: 'back', label: 'Back View' },
  { view: 'side', label: 'Side View' },
  { view: 'detail', label: 'Close-Up / Seal' },
];

/**
 * Resolves exact view slots (`front`, `back`, `side`, `detail`) for a packaging option.
 * Never falls back to an unrelated product or packaging image when a view is absent;
 * returns `image: null` so UI renders an honest Admin Image Upload Placeholder.
 */
export function resolvePackagingViewSlots(pkg: ProductPackagingItem | null | undefined): ResolvedGallerySlot[] {
  const images = (pkg?.images || []).filter((img) => Boolean(img?.url?.trim()));
  return VIEW_ORDER.map(({ view, label }) => {
    const match = images.find((img) => img.view === view) || null;
    return { view, label, image: match };
  });
}

export function validateMinimumOrderQuantity(quantity: number, moq: number): boolean {
  return Number.isFinite(quantity) && quantity >= Math.max(1, moq);
}
