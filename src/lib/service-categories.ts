export const serviceCategoryValues = [
  "HAIR_CARE",
  "SKIN_CARE",
  "NAIL_CARE",
  "MAKEUP",
  "HAIR_REMOVAL",
  "MASSAGE_SPA",
  "MENS_GROOMING",
  "EYELASHES_EYEBROWS",
  "HENNA_MEHNDI",
  "BEAUTY_PACKAGES",
  "OTHER",
] as const;

export type ServiceCategoryValue = typeof serviceCategoryValues[number];

const serviceCategoryLabels: Record<ServiceCategoryValue, string> = {
  HAIR_CARE: "Hair Care",
  SKIN_CARE: "Skin Care",
  NAIL_CARE: "Nail Care",
  MAKEUP: "Makeup",
  HAIR_REMOVAL: "Hair Removal",
  MASSAGE_SPA: "Massage & Spa",
  MENS_GROOMING: "Men's Grooming",
  EYELASHES_EYEBROWS: "Eyelashes & Eyebrows",
  HENNA_MEHNDI: "Henna & Mehndi",
  BEAUTY_PACKAGES: "Beauty Packages",
  OTHER: "Other",
};

export const serviceCategories = serviceCategoryValues.map((value) => ({
  value,
  label: serviceCategoryLabels[value],
}));

export type SalonServiceAudience = "ALL" | "HIM" | "HER";
type CategorizedService = { gender: string; serviceCategory: string | null };

export function servicesForAudience<T extends CategorizedService>(
  services: readonly T[],
  audience: SalonServiceAudience,
) {
  return services.filter((service) => {
    if (audience === "ALL") return true;
    if (audience === "HIM") return service.gender === "MALE" || service.gender === "UNISEX";
    return service.gender === "FEMALE" || service.gender === "UNISEX";
  });
}

export function categoriesForServices(services: readonly CategorizedService[]) {
  return serviceCategories.filter((category) =>
    services.some((service) => service.serviceCategory === category.value),
  );
}

export function serviceCategoryLabel(value: string | null | undefined) {
  return serviceCategories.find((category) => category.value === value)?.label ?? null;
}
