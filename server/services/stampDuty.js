/**
 * Karnataka Stamp Duty & Registration Fee Calculator (example statutory rates).
 */
export function calculateKarnatakaStampDuty({ priceInr = 0, areaSqft = 0, guidanceRatePerSqft = 4500 }) {
  const price = Math.max(0, Number(priceInr) || 0);
  const area = Math.max(0, Number(areaSqft) || 0);
  const estimatedGuidanceValue = area > 0 ? Math.round(area * guidanceRatePerSqft) : 0;
  const dutiableValue = Math.max(price, estimatedGuidanceValue);

  let stampDutyRate = 0.05; // > 45 Lakhs
  if (dutiableValue <= 2000000) {
    stampDutyRate = 0.02; // <= 20 Lakhs
  } else if (dutiableValue <= 4500000) {
    stampDutyRate = 0.03; // 20L - 45L
  }

  const baseStampDuty = Math.round(dutiableValue * stampDutyRate);
  const surcharge = dutiableValue > 3500000 ? Math.round(baseStampDuty * 0.1) : 0; // 10% cess/surcharge
  const totalStampDuty = baseStampDuty + surcharge;
  const registrationFee = Math.round(dutiableValue * 0.01); // 1% registration fee
  const totalPayable = totalStampDuty + registrationFee;

  return {
    priceInr: price,
    areaSqft: area,
    estimatedGuidanceValue,
    dutiableValue,
    stampDutyRatePct: Math.round(stampDutyRate * 100),
    baseStampDuty,
    surcharge,
    totalStampDuty,
    registrationFee,
    totalPayable
  };
}
