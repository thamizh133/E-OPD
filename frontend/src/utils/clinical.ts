export function computeBmi(weightKg: number, heightCm: number): { bmi: number; category: string } {
  if (!weightKg || !heightCm || heightCm <= 0) {
    return { bmi: 0, category: '-' };
  }
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  // WHO Asia-Pacific / Indian consensus cutoffs (MoHFW / ICMR)
  let category = 'Normal';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 23.0) category = 'Normal';
  else if (bmi < 25.0) category = 'Overweight';
  else category = 'Obese';
  return { bmi, category };
}

/**
 * Indian Retail Pharmacy GST Calculation (MRP-inclusive):
 * - Selling price per unit is capped at MRP (if MRP > 0).
 * - GST is back-calculated from the inclusive net amount and split equally into CGST + SGST.
 */
export function calcIndianGstLine(
  perUnitPrice: number,
  mrp: number,
  billableCount: number,
  discount: number,
  gstPercent: number
): {
  effectiveUnitPrice: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  amount: number;
} {
  const effectiveUnitPrice = mrp > 0 ? Math.min(perUnitPrice || mrp, mrp) : perUnitPrice;
  const gross = effectiveUnitPrice * billableCount;
  const amount = Number(Math.max(0, gross - discount).toFixed(2));
  const taxableAmount = Number((amount / (1 + (gstPercent || 0) / 100)).toFixed(2));
  const totalGst = Number((amount - taxableAmount).toFixed(2));
  const cgstAmount = Number((totalGst / 2).toFixed(2));
  const sgstAmount = Number((totalGst - cgstAmount).toFixed(2));
  return { effectiveUnitPrice, taxableAmount, cgstAmount, sgstAmount, amount };
}
