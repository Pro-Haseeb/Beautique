import { prisma } from "@/lib/prisma";

const DEFAULT_MODEL = "prime-intellect/intellect-4:free";

type ChatMessage = { role: "user" | "assistant"; content: string };

export async function sendBeautyChat(messages: ChatMessage[], rateKey: string) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OpenRouter is not configured.");
  const model = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
  const windowStart = new Date(Date.now() - 60 * 60 * 1000);
  const usageCount = await prisma.aIUsage.count({ where: { key: rateKey, createdAt: { gte: windowStart } } });
  if (usageCount >= 20) throw Object.assign(new Error("AI request limit reached. Please try again later."), { status: 429 });

  const services = await prisma.service.findMany({ where: { active: true }, include: { category: true }, take: 30, orderBy: { name: "asc" } });
  const serviceContext = services.map(s => `${s.name} | ${s.category.name} | PKR ${s.price} | ${s.durationMin} min`).join("\n");
  const system = `You are Beautique's beauty assistant for Pakistan. Use only the live salon context below for recommendations and prices. Never invent unavailable services or availability. Suggest booking through Beautique and ask clarifying questions. Keep responses concise and practical. Do not diagnose medical conditions or replace professional medical advice. Do not request passwords, CNICs, payment details, or other sensitive identifiers.\n\nServices:\n${serviceContext}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);
  let response: Response;
  try {
    response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "Beautique",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, ...messages.slice(-12)],
        max_tokens: 500,
        temperature: 0.5,
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    if (response.status === 401) throw Object.assign(new Error("The AI provider rejected the configured API key."), { status: 502 });
    if (response.status === 429) throw Object.assign(new Error("The AI provider quota or rate limit was reached."), { status: 429 });
    throw Object.assign(new Error("The AI provider is temporarily unavailable."), { status: 502 });
  }
  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw Object.assign(new Error("The AI provider returned an invalid response."), { status: 502 });
  await prisma.aIUsage.create({ data: { key: rateKey } });
  return { content: content.trim().slice(0, 4000), model };
}
