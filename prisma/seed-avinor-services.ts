import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const salonSlug = "avinor";
const folder = "beautique/services/avinor-demo";

const services = [
  {
    name: "Signature Men's Haircut",
    serviceCategory: "HAIR_CARE",
    gender: "MALE",
    price: 1500,
    durationMin: 30,
    includedDetails: ["Haircut", "Hair Wash", "Hair Styling"],
    description: "A professional men's haircut tailored to individual hair type and styling preferences.",
    image: "photo-1605497788044-5a32c7078486",
    publicId: "signature-mens-haircut",
  },
  {
    name: "Premium Beard Grooming",
    serviceCategory: "MENS_GROOMING",
    gender: "MALE",
    price: 800,
    durationMin: 30,
    includedDetails: ["Beard Trimming", "Beard Shaping", "Hot Towel"],
    description: "Professional beard grooming for a clean and refined appearance.",
    image: "photo-1503951914875-452162b0f3f1",
    publicId: "premium-beard-grooming",
  },
  {
    name: "Luxury Hair Coloring",
    serviceCategory: "HAIR_CARE",
    gender: "FEMALE",
    price: 5500,
    durationMin: 120,
    includedDetails: ["Hair Coloring", "Hair Wash", "Conditioning", "Blow Dry"],
    description: "Personalized hair coloring according to the customer's preferred shade and hairstyle.",
    image: "photo-1617391654484-2894196c2cc9",
    publicId: "luxury-hair-coloring",
  },
  {
    name: "Acrylic Nail Extensions",
    serviceCategory: "NAIL_CARE",
    gender: "FEMALE",
    price: 3500,
    durationMin: 60,
    includedDetails: ["Acrylic Extensions", "Nail Shaping", "Nail Polish", "Nail Finishing"],
    description: "Professionally applied acrylic nail extensions with a refined finish.",
    image: "photo-1632345031435-8727f6897d53",
    publicId: "acrylic-nail-extensions",
  },
  {
    name: "Deep Cleansing Facial",
    serviceCategory: "SKIN_CARE",
    gender: "UNISEX",
    price: 2500,
    durationMin: 45,
    includedDetails: ["Cleansing", "Exfoliation", "Facial Massage", "Moisturizing"],
    description: "A relaxing facial service suitable for both male and female customers.",
    image: "photo-1616394584738-fc6e612e71b9",
    maleImage: "photo-1728949202477-bad2935775cb",
    publicId: "deep-cleansing-facial",
  },
  {
    name: "Relaxing Head Massage",
    serviceCategory: "MASSAGE_SPA",
    gender: "UNISEX",
    price: 1200,
    durationMin: 30,
    includedDetails: ["Scalp Massage", "Relaxation", "Head Massage"],
    description: "A relaxing head and scalp massage suitable for both men and women.",
    image: "photo-1570172619644-dfd03ed5d881",
    maleImage: "photo-1542848284-8afa78a08ccb",
    publicId: "relaxing-head-massage",
  },
] as const;

function stockImageUrl(photoId: string) {
  const params = new URLSearchParams({ fit: "crop", w: "1200", h: "800", q: "85" });
  return `https://images.unsplash.com/${photoId.startsWith("photo-") ? photoId : `photo-${photoId}`}?${params}`;
}

async function uploadImage(photoId: string, publicId: string) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary environment variables are not configured.");
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder, overwrite: "true", public_id: publicId, timestamp: String(timestamp) };
  const signatureBase = Object.entries(params)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const signature = createHash("sha1").update(`${signatureBase}${apiSecret}`).digest("hex");
  const form = new FormData();
  form.set("file", stockImageUrl(photoId));
  form.set("api_key", apiKey);
  form.set("timestamp", String(timestamp));
  form.set("folder", folder);
  form.set("public_id", publicId);
  form.set("overwrite", "true");
  form.set("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  const payload = await response.json() as {
    secure_url?: string;
    width?: number;
    height?: number;
    error?: { message?: string };
  };
  if (!response.ok || !payload.secure_url || !payload.width || !payload.height) {
    throw new Error(`Cloudinary upload failed for ${publicId}: ${payload.error?.message ?? "Invalid upload response"}`);
  }
  return payload.secure_url;
}

async function verifyStoredImage(url: string, publicId: string) {
  const response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(20_000) });
  if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) {
    throw new Error(`Stored image verification failed for ${publicId}.`);
  }
}

async function main() {
  const salon = await prisma.salon.findUnique({ where: { slug: salonSlug }, select: { id: true, name: true, active: true, status: true } });
  if (!salon || !salon.active || salon.status !== "APPROVED") {
    throw new Error("The existing approved, active Avinor salon was not found. No salon will be created.");
  }

  const names = services.map((service) => service.name);
  const existingServices = await prisma.service.findMany({ where: { salonId: salon.id, name: { in: names } } });
  for (const service of services) {
    const matches = existingServices.filter((existing) => existing.name === service.name);
    if (matches.length > 1) throw new Error(`Duplicate service records already exist for "${service.name}".`);
    if (matches.length === 1 && !matches[0].isDemo) {
      throw new Error(`"${service.name}" already exists as an owner-approved service; refusing to overwrite it.`);
    }
  }

  const uploadedImages = new Map<string, string>();
  for (const service of services) {
    uploadedImages.set(service.publicId, await uploadImage(service.image, service.publicId));
    if ("maleImage" in service) {
      uploadedImages.set(`${service.publicId}-male`, await uploadImage(service.maleImage, `${service.publicId}-male`));
    }
  }
  for (const [publicId, imageUrl] of uploadedImages) {
    await verifyStoredImage(imageUrl, publicId);
  }

  for (const service of services) {
    const imageUrl = uploadedImages.get(service.publicId);
    if (!imageUrl) throw new Error(`Missing uploaded image for "${service.name}".`);
    const maleImageUrl = "maleImage" in service ? uploadedImages.get(`${service.publicId}-male`) : null;
    if ("maleImage" in service && !maleImageUrl) throw new Error(`Missing male image for "${service.name}".`);

    const data = {
      salonId: salon.id,
      name: service.name,
      serviceCategory: service.serviceCategory,
      gender: service.gender,
      price: service.price,
      durationMin: service.durationMin,
      includedDetails: [...service.includedDetails],
      description: service.description,
      shortDescription: service.description,
      imageUrl,
      maleImageUrl,
      active: true,
      isDemo: true,
      suitablePreferences: [],
    };
    const existing = existingServices.find((item) => item.name === service.name);
    if (existing) {
      await prisma.service.update({ where: { id: existing.id }, data });
    } else {
      await prisma.service.create({ data });
    }
  }

  const seeded = await prisma.service.findMany({
    where: { salonId: salon.id, name: { in: names } },
    select: { name: true, gender: true, serviceCategory: true, price: true, durationMin: true, includedDetails: true, active: true, isDemo: true, imageUrl: true, maleImageUrl: true },
  });
  const verifiedByName = new Map(seeded.map((service) => [service.name, service]));
  if (seeded.length !== services.length || services.some((expected) => {
    const actual = verifiedByName.get(expected.name);
    return !actual
      || actual.gender !== expected.gender
      || actual.serviceCategory !== expected.serviceCategory
      || actual.price !== expected.price
      || actual.durationMin !== expected.durationMin
      || actual.active !== true
      || actual.isDemo !== true
      || JSON.stringify(actual.includedDetails) !== JSON.stringify(expected.includedDetails)
      || !actual.imageUrl
      || ("maleImage" in expected && !actual.maleImageUrl);
  })) {
    throw new Error("Post-seed verification failed; expected six active demo services with their required images.");
  }
  console.log(`Seeded and verified ${seeded.length} active demo services for ${salon.name}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Avinor demo-service seed failed.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
