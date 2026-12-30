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
type ServiceWithImage = CategorizedService & { imageUrl: string | null; maleImageUrl?: string | null };

const maleServiceImages: Partial<Record<string, string>> = {
  HAIR_CARE: "https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=900&q=80",
  SKIN_CARE: "https://images.unsplash.com/photo-1728949202477-bad2935775cb?auto=format&fit=crop&w=900&q=80",
  NAIL_CARE: "https://images.unsplash.com/photo-1585757515991-d36d0558ece0?auto=format&fit=crop&w=900&q=80",
  MENS_GROOMING: "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=900&q=80",
};
const defaultMaleServiceImage = maleServiceImages.MENS_GROOMING;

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

export function serviceImageForAudience(service: ServiceWithImage, audience: SalonServiceAudience) {
  return serviceImagesForAudience(service, audience)[0] ?? null;
}

export function serviceImagesForAudience(service: ServiceWithImage, audience: SalonServiceAudience) {
  if (service.gender !== "UNISEX") return service.imageUrl ? [service.imageUrl] : [];
  const maleImage = service.maleImageUrl
    || maleServiceImages[service.serviceCategory ?? ""]
    || defaultMaleServiceImage
    || service.imageUrl;
  if (audience === "HIM") return maleImage ? [maleImage] : [];
  if (audience === "HER") return service.imageUrl ? [service.imageUrl] : [];
  return [service.imageUrl, maleImage].filter(
    (image, index, images): image is string => Boolean(image) && (index === 0 || image !== images[0]),
  );
}

export function categoriesForServices(services: readonly CategorizedService[]) {
  return serviceCategories.filter((category) =>
    services.some((service) => service.serviceCategory === category.value),
  );
}

export function serviceCategoryLabel(value: string | null | undefined) {
  return serviceCategories.find((category) => category.value === value)?.label ?? null;
}
