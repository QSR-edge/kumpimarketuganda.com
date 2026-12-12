export interface WithdrawalTariffBand {
  minUgx: number;
  maxUgx: number;
  baseFeeUgx: number;
}

export interface WithdrawalBreakdown {
  valid: boolean;
  reason?: string;
  minAllowedUgx: number;
  maxAllowedUgx: number;
  band: WithdrawalTariffBand | null;
  bandLabel: string;
  amountUgx: number;
  baseFeeUgx: number;
  markupPercent: number;
  kumpiMarkupUgx: number;
  totalFeeUgx: number;
  netAmountUgx: number;
}

export const DEFAULT_KUMPI_MARKUP_PERCENT = 20;

export const DEFAULT_JJUMA_WITHDRAWAL_TARIFF: ReadonlyArray<WithdrawalTariffBand> = [
  { minUgx: 1, maxUgx: 19999, baseFeeUgx: 1000 },
  { minUgx: 20000, maxUgx: 50000, baseFeeUgx: 1500 },
  { minUgx: 50001, maxUgx: 100000, baseFeeUgx: 2000 },
  { minUgx: 100001, maxUgx: 125000, baseFeeUgx: 2500 },
  { minUgx: 125001, maxUgx: 200000, baseFeeUgx: 3500 },
  { minUgx: 200001, maxUgx: 300000, baseFeeUgx: 5000 },
  { minUgx: 300001, maxUgx: 400000, baseFeeUgx: 6500 },
  { minUgx: 400001, maxUgx: 500000, baseFeeUgx: 8000 },
  { minUgx: 500001, maxUgx: 600000, baseFeeUgx: 9500 },
  { minUgx: 600001, maxUgx: 700000, baseFeeUgx: 11000 },
  { minUgx: 700001, maxUgx: 800000, baseFeeUgx: 12500 },
  { minUgx: 800001, maxUgx: 900000, baseFeeUgx: 14000 },
  { minUgx: 900001, maxUgx: 1000000, baseFeeUgx: 16000 },
  { minUgx: 1000001, maxUgx: 1250000, baseFeeUgx: 20000 },
  { minUgx: 1250001, maxUgx: 1500000, baseFeeUgx: 24000 },
  { minUgx: 1500001, maxUgx: 1750000, baseFeeUgx: 28000 },
  { minUgx: 1750001, maxUgx: 2000000, baseFeeUgx: 32000 },
  { minUgx: 2000001, maxUgx: 2500000, baseFeeUgx: 40000 },
  { minUgx: 2500001, maxUgx: 3000000, baseFeeUgx: 48000 },
  { minUgx: 3000001, maxUgx: 3500000, baseFeeUgx: 56000 },
  { minUgx: 3500001, maxUgx: 4000000, baseFeeUgx: 64000 },
  { minUgx: 4000001, maxUgx: 4500000, baseFeeUgx: 72000 },
  { minUgx: 4500001, maxUgx: 5000000, baseFeeUgx: 80000 },
];

export function cloneDefaultWithdrawalTariff(): WithdrawalTariffBand[] {
  return DEFAULT_JJUMA_WITHDRAWAL_TARIFF.map((b) => ({ ...b }));
}

export function formatTariffBandLabel(band: Pick<WithdrawalTariffBand, 'minUgx' | 'maxUgx'>): string {
  return `UGX ${Number(band.minUgx || 0).toLocaleString()} - ${Number(band.maxUgx || 0).toLocaleString()}`;
}

export function normalizeMarkupPercent(rawMarkupPercent: unknown): number {
  if (rawMarkupPercent === undefined || rawMarkupPercent === null || rawMarkupPercent === '') {
    return DEFAULT_KUMPI_MARKUP_PERCENT;
  }
  const num = Number(rawMarkupPercent);
  if (!Number.isFinite(num)) return DEFAULT_KUMPI_MARKUP_PERCENT;
  return Math.max(0, Math.min(100, Math.round(num * 100) / 100));
}

export function validateAndNormalizeWithdrawalTariffConfig(
  rawBands: unknown,
  rawMarkupPercent: unknown
): {
  ok: boolean;
  error?: string;
  bands?: WithdrawalTariffBand[];
  markupPercent?: number;
} {
  const numMarkup = Number(
    rawMarkupPercent === undefined || rawMarkupPercent === null || rawMarkupPercent === ''
      ? DEFAULT_KUMPI_MARKUP_PERCENT
      : rawMarkupPercent
  );
  if (!Number.isFinite(numMarkup) || numMarkup < 0 || numMarkup > 100) {
    return { ok: false, error: 'Kumpi withdrawal markup percentage must be between 0% and 100%.' };
  }
  const markupPercent = Math.round(numMarkup * 100) / 100;

  if (!Array.isArray(rawBands) || rawBands.length === 0) {
    return { ok: false, error: 'At least one withdrawal tariff band is required.' };
  }
  if (rawBands.length > 100) {
    return { ok: false, error: 'Withdrawal tariff cannot exceed 100 bands.' };
  }

  const parsed: WithdrawalTariffBand[] = [];
  for (let i = 0; i < rawBands.length; i++) {
    const item = rawBands[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') {
      return { ok: false, error: `Tariff band #${i + 1} is invalid.` };
    }
    const minUgx = Math.floor(Number(item.minUgx));
    const maxUgx = Math.floor(Number(item.maxUgx));
    const baseFeeUgx = Math.round(Number(item.baseFeeUgx));
    if (!Number.isFinite(minUgx) || minUgx < 1) {
      return { ok: false, error: `Tariff band #${i + 1}: minimum amount must be at least UGX 1.` };
    }
    if (!Number.isFinite(maxUgx) || maxUgx < minUgx) {
      return { ok: false, error: `Tariff band #${i + 1}: maximum amount must be >= minimum amount.` };
    }
    if (!Number.isFinite(baseFeeUgx) || baseFeeUgx < 0) {
      return { ok: false, error: `Tariff band #${i + 1}: base fee cannot be negative.` };
    }
    if (maxUgx > 100_000_000) {
      return { ok: false, error: `Tariff band #${i + 1}: maximum amount is out of supported range.` };
    }
    parsed.push({ minUgx, maxUgx, baseFeeUgx });
  }

  parsed.sort((a, b) => a.minUgx - b.minUgx || a.maxUgx - b.maxUgx);
  for (let i = 1; i < parsed.length; i++) {
    const prev = parsed[i - 1];
    const curr = parsed[i];
    if (curr.minUgx <= prev.maxUgx) {
      return {
        ok: false,
        error: `Overlapping tariff bands detected between ${formatTariffBandLabel(prev)} and ${formatTariffBandLabel(curr)}.`,
      };
    }
  }

  return { ok: true, bands: parsed, markupPercent };
}

export function resolveWithdrawalSettingsConfig(settings?: Record<string, any> | null): {
  tariffBands: WithdrawalTariffBand[];
  markupPercent: number;
} {
  const markupPercent = normalizeMarkupPercent(settings?.withdrawalMarkupPercent);
  const validated = Array.isArray(settings?.withdrawalTariffBands) && settings.withdrawalTariffBands.length > 0
    ? validateAndNormalizeWithdrawalTariffConfig(settings.withdrawalTariffBands, markupPercent)
    : null;
  if (validated?.ok && validated.bands) {
    return {
      tariffBands: validated.bands,
      markupPercent: validated.markupPercent ?? markupPercent,
    };
  }
  return {
    tariffBands: cloneDefaultWithdrawalTariff(),
    markupPercent,
  };
}

export function calculateWithdrawalBreakdown(
  rawAmountUgx: unknown,
  rawTariffBands?: ReadonlyArray<WithdrawalTariffBand> | null,
  rawMarkupPercent?: unknown
): WithdrawalBreakdown {
  const bands =
    Array.isArray(rawTariffBands) && rawTariffBands.length > 0
      ? [...rawTariffBands]
          .map((b) => ({
            minUgx: Math.floor(Number(b.minUgx || 0)),
            maxUgx: Math.floor(Number(b.maxUgx || 0)),
            baseFeeUgx: Math.max(0, Math.round(Number(b.baseFeeUgx || 0))),
          }))
          .filter((b) => b.minUgx >= 1 && b.maxUgx >= b.minUgx)
          .sort((a, b) => a.minUgx - b.minUgx)
      : cloneDefaultWithdrawalTariff();

  const markupPercent = normalizeMarkupPercent(rawMarkupPercent);
  const minAllowedUgx = bands.length > 0 ? bands[0].minUgx : 1;
  const maxAllowedUgx = bands.length > 0 ? bands[bands.length - 1].maxUgx : 5000000;
  const numericAmount = Number(rawAmountUgx);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || !Number.isInteger(numericAmount)) {
    return {
      valid: false,
      reason: 'Enter a whole-number withdrawal amount in UGX.',
      minAllowedUgx,
      maxAllowedUgx,
      band: null,
      bandLabel: '',
      amountUgx: Number.isFinite(numericAmount) && numericAmount > 0 ? Math.floor(numericAmount) : 0,
      baseFeeUgx: 0,
      markupPercent,
      kumpiMarkupUgx: 0,
      totalFeeUgx: 0,
      netAmountUgx: 0,
    };
  }

  const amountUgx = Math.floor(numericAmount);
  const matched = bands.find((b) => amountUgx >= b.minUgx && amountUgx <= b.maxUgx) || null;
  if (!matched) {
    return {
      valid: false,
      reason:
        amountUgx < minAllowedUgx || amountUgx > maxAllowedUgx
          ? `Withdrawal amount must be between UGX ${minAllowedUgx.toLocaleString()} and UGX ${maxAllowedUgx.toLocaleString()}.`
          : `No configured withdrawal tariff band covers UGX ${amountUgx.toLocaleString()}.`,
      minAllowedUgx,
      maxAllowedUgx,
      band: null,
      bandLabel: '',
      amountUgx,
      baseFeeUgx: 0,
      markupPercent,
      kumpiMarkupUgx: 0,
      totalFeeUgx: 0,
      netAmountUgx: 0,
    };
  }

  const baseFeeUgx = Math.max(0, Math.round(matched.baseFeeUgx));
  const kumpiMarkupUgx = Math.max(0, Math.round((baseFeeUgx * markupPercent) / 100));
  const totalFeeUgx = baseFeeUgx + kumpiMarkupUgx;
  const netAmountUgx = amountUgx - totalFeeUgx;
  const bandLabel = formatTariffBandLabel(matched);

  if (netAmountUgx <= 0) {
    return {
      valid: false,
      reason: `Withdrawal amount (UGX ${amountUgx.toLocaleString()}) must exceed the total withdrawal fee of UGX ${totalFeeUgx.toLocaleString()}.`,
      minAllowedUgx,
      maxAllowedUgx,
      band: matched,
      bandLabel,
      amountUgx,
      baseFeeUgx,
      markupPercent,
      kumpiMarkupUgx,
      totalFeeUgx,
      netAmountUgx: 0,
    };
  }

  return {
    valid: true,
    minAllowedUgx,
    maxAllowedUgx,
    band: matched,
    bandLabel,
    amountUgx,
    baseFeeUgx,
    markupPercent,
    kumpiMarkupUgx,
    totalFeeUgx,
    netAmountUgx,
  };
}
