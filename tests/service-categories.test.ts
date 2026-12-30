import { describe, expect, it } from "vitest";
import { categoriesForServices, serviceImageForAudience, serviceImagesForAudience, servicesForAudience } from "../src/lib/service-categories";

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

  it("uses male imagery for unisex services in For Him and keeps the original image in For Her", () => {
    const service = { gender: "UNISEX", serviceCategory: "NAIL_CARE", imageUrl: "female-service-image.jpg" };
    expect(serviceImageForAudience(service, "HIM")).toContain("photo-1585757515991-d36d0558ece0");
    expect(serviceImageForAudience(service, "HER")).toBe("female-service-image.jpg");
  });

  it("uses stored male and female images for unisex services in audience tabs and both in All", () => {
    const service = {
      gender: "UNISEX",
      serviceCategory: "SKIN_CARE",
      imageUrl: "female-facial.jpg",
      maleImageUrl: "male-facial.jpg",
    };
    expect(serviceImagesForAudience(service, "ALL")).toEqual(["female-facial.jpg", "male-facial.jpg"]);
    expect(serviceImagesForAudience(service, "HIM")).toEqual(["male-facial.jpg"]);
    expect(serviceImagesForAudience(service, "HER")).toEqual(["female-facial.jpg"]);
  });
});
