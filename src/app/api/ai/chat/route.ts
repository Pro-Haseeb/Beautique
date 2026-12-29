import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendBeautyChat } from "@/lib/openrouter";

const bodySchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(2000),
  })).min(1).max(12),
  salonId: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Please enter a valid message." }, { status: 400 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  try {
    const result = await sendBeautyChat(parsed.data.messages, ip, parsed.data.salonId);
    return NextResponse.json({ data: result });
  } catch (error) {
    const status = error instanceof Object && "status" in error ? Number((error as {status?:number}).status) : 500;
    const message = error instanceof Error ? error.message : "The AI assistant is temporarily unavailable.";
    return NextResponse.json({ error: message }, { status: status >= 400 && status < 600 ? status : 500 });
  }
}
