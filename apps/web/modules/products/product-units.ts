import type { Product } from "@stock-management/types";

export function getPrimaryUnit(product?: Product | null) {
  return product?.primary_unit || product?.unit?.split("/")[0] || "หน่วย";
}

export function getBaseUnit(product?: Product | null) {
  return product?.base_unit || product?.unit?.split("/")[1] || getPrimaryUnit(product);
}

export function getConversionQty(product?: Product | null) {
  const conversionQty = Number(product?.conversion_qty ?? 1);

  return Number.isFinite(conversionQty) && conversionQty > 0 ? conversionQty : 1;
}

export function toBaseQty(product: Product, quantity: number, unit?: string | null) {
  const primaryUnit = getPrimaryUnit(product);
  const conversionQty = getConversionQty(product);

  if ((unit || primaryUnit) === primaryUnit) {
    return quantity * conversionQty;
  }

  return quantity;
}

export function formatProductQty(product: Product, baseQty: number) {
  const primaryUnit = getPrimaryUnit(product);
  const baseUnit = getBaseUnit(product);
  const conversionQty = getConversionQty(product);
  const safeBaseQty = Math.max(0, baseQty);

  if (conversionQty <= 1 || primaryUnit === baseUnit) {
    return `${safeBaseQty.toLocaleString()} ${baseUnit}`;
  }

  const primaryQty = Math.floor(safeBaseQty / conversionQty);
  const remainderQty = safeBaseQty % conversionQty;

  if (remainderQty === 0) {
    return `${primaryQty.toLocaleString()} ${primaryUnit}`;
  }

  if (primaryQty === 0) {
    return `${remainderQty.toLocaleString()} ${baseUnit}`;
  }

  return `${primaryQty.toLocaleString()} ${primaryUnit} ${remainderQty.toLocaleString()} ${baseUnit}`;
}

export function formatBaseQty(product: Product, baseQty: number) {
  const baseUnit = getBaseUnit(product);
  const safeBaseQty = Math.max(0, baseQty);

  return `${safeBaseQty.toLocaleString()} ${baseUnit}`;
}
