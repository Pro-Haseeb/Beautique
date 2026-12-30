import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getActiveAdmin } from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  const user = await getActiveAdmin();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "SALON_ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ error: "Cloudinary environment variables are not configured" }, { status: 500 });
  }

  const incoming = await request.formData();
  const file = incoming.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json({ error: "Image file is required" }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Only image files are allowed" }, { status: 400 });
  }
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Image must be 5 MB or smaller" }, { status: 400 });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "beautique/salons";
  const signature = createHash("sha1")
    .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
    .digest("hex");

  const uploadData = new FormData();
  uploadData.append("file", file);
  uploadData.append("api_key", apiKey);
  uploadData.append("timestamp", String(timestamp));
  uploadData.append("folder", folder);
  uploadData.append("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: uploadData,
  });
  const result = await response.json();
  if (!response.ok) {
    return NextResponse.json({ error: result.error?.message || "Cloudinary upload failed" }, { status: 502 });
  }

  return NextResponse.json({ url: result.secure_url, publicId: result.public_id });
}
