import { describe, expect, it } from "vitest";
import { categoriesForServices, servicesForAudience } from "../src/lib/service-categories";

const services = [
  { id: "hair", gender: "MALE", serviceCategory: "HAIR_CARE" },
  { id: "nails-female", gender: "FEMALE", serviceCategory: "NAIL_CARE" },
  { id: "nails-unisex", gender: "UNISEX", serviceCategory: "NAIL_CARE" },
  { id: "uncategorized", gender: "UNISEX", serviceCategory: null },
];

describe("salon service category filters", () => {
  it("includes unisex services for both audience filters", () => {
    expect(servicesForAudience(services, "HIM").map((service) => service.id)).toEqual([
      "hair",
      "nails-unisex",
      "uncategorized",
    ]);
    expect(servicesForAudience(services, "HER").map((service) => service.id)).toEqual([
      "nails-female",
      "nails-unisex",
      "uncategorized",
    ]);
  });

  it("shows only categories with services in the selected audience", () => {
    const maleCategories = categoriesForServices(servicesForAudience(services, "HIM"));
    const femaleCategories = categoriesForServices(servicesForAudience(services, "HER"));
    expect(maleCategories.map((category) => category.value)).toEqual(["HAIR_CARE", "NAIL_CARE"]);
    expect(femaleCategories.map((category) => category.value)).toEqual(["NAIL_CARE"]);
  });
});
