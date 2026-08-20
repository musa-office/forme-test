/**
 * Variant resolution, shared by the product page and quick view.
 *
 * One implementation on purpose: a shopper who picks Cognac + Natural Oak in
 * the modal and the same pair on the product page must be shown the same price
 * and add the same line to their cart. Two copies of this matching drift, and
 * the symptom is a cart that disagrees with the page the shopper bought from.
 */

export interface VariantLike {
  id: string;
  options: Record<string, string>;
  price: number;
  compareAtPrice?: number;
  available: boolean;
}

export interface OptionValueLike {
  value: string;
  label: string;
  hex?: string;
  available?: boolean;
}

export interface OptionGroupLike {
  name: string;
  kind: 'swatch' | 'pill';
  values: OptionValueLike[];
}

/** The variant matching every chosen option, or undefined if none does. */
export function findVariant<T extends VariantLike>(
  variants: T[],
  selection: Record<string, string>,
): T | undefined {
  return variants.find((variant) =>
    Object.entries(selection).every(([name, value]) => variant.options[name] === value),
  );
}

/**
 * The first selection worth showing.
 *
 * Prefers a combination that is actually available, so a product whose first
 * listed finish happens to be out of stock does not open on a disabled Add to
 * Cart button. Falls back to the first value of each group when nothing is
 * available, because showing a disabled state is better than showing nothing.
 */
export function defaultSelection(
  groups: OptionGroupLike[],
  variants: VariantLike[],
): Record<string, string> {
  const first: Record<string, string> = {};
  for (const group of groups) {
    if (group.values[0]) first[group.name] = group.values[0].value;
  }

  if (findVariant(variants, first)?.available) return first;

  const availableVariant = variants.find((variant) => variant.available);
  if (!availableVariant) return first;

  // Only copy the keys the groups declare — a variant may carry options the
  // page is not rendering.
  const fromVariant: Record<string, string> = {};
  for (const group of groups) {
    const value = availableVariant.options[group.name];
    fromVariant[group.name] = value ?? first[group.name] ?? '';
  }
  return fromVariant;
}

/**
 * Whether choosing `value` for `groupName` leads to any available variant,
 * holding the rest of the current selection.
 *
 * Used to grey out a finish that cannot be had with the frame already chosen —
 * the source rendered one hard-coded "unavailable" pill and never computed
 * this.
 */
export function isOptionReachable(
  variants: VariantLike[],
  selection: Record<string, string>,
  groupName: string,
  value: string,
): boolean {
  const candidate = { ...selection, [groupName]: value };
  return variants.some(
    (variant) =>
      variant.available &&
      Object.entries(candidate).every(([name, chosen]) => variant.options[name] === chosen),
  );
}
