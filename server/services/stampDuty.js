/**
 * Karnataka stamp duty and registration fee estimate.
 * - Stamp duty 5%. The 2% (up to 20 lakh) and 3% (20-45 lakh) rates are for the FIRST sale of a new flat.
 * - Cess: 10% of stamp duty. Surcharge: 2% of stamp duty in urban areas, 3% in rural areas.
 * - Registration fee: 2% since 31 August 2025 (earlier 1%).
 * Duty is charged on the higher of the agreed price and the guidance value.
 */
export const REGISTRATION_FEE_PCT = 2;
export const TDS_THRESHOLD = 5000000;

export function calculateKarnatakaStampDuty({ priceInr = 0, areaSqft = 0, guidanceRatePerSqft = 4500, guidanceValueInr = 0, newFlat = false, rural = false }) {
  const price = Math.max(0, Number(priceInr) || 0);
  const area = Math.max(0, Number(areaSqft) || 0);
  const rate = Math.max(0, Number(guidanceRatePerSqft) || 0);
  const estimatedGuidanceValue = Math.max(0, Number(guidanceValueInr) || 0) || Math.round(area * rate);
  const dutiableValue = Math.max(price, estimatedGuidanceValue);

  let pct = 5;
  if (newFlat && dutiableValue <= 2000000) pct = 2;
  else if (newFlat && dutiableValue <= 4500000) pct = 3;

  const baseStampDuty = Math.round((dutiableValue * pct) / 100);
  const cess = Math.round(baseStampDuty * 0.1);
  const surchargeOnly = Math.round((baseStampDuty * (rural ? 3 : 2)) / 100);
  const surcharge = cess + surchargeOnly;
  const totalStampDuty = baseStampDuty + surcharge;
  const registrationFee = Math.round((dutiableValue * REGISTRATION_FEE_PCT) / 100);

  return {
    priceInr: price,
    areaSqft: area,
    estimatedGuidanceValue,
    dutiableValue,
    stampDutyRatePct: pct,
    baseStampDuty,
    cess,
    surchargeOnly,
    surcharge,
    totalStampDuty,
    registrationFeePct: REGISTRATION_FEE_PCT,
    registrationFee,
    totalPayable: totalStampDuty + registrationFee,
    // Deducted from the price and paid to the Income Tax Department by the buyer; not an extra cost.
    buyerTds: dutiableValue >= TDS_THRESHOLD ? Math.round(dutiableValue * 0.01) : 0
  };
}
