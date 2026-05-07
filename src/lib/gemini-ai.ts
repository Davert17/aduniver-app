import type { AdType } from "@/lib/ads-permissions";
import { createZipBase64FromTextFiles } from "@/lib/zip";

const GEMINI_BASE_URL = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta";
const GEMINI_TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
const GEMINI_IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "imagen-4.0-generate-001";
const parsedLandingImageCount = Number(process.env.GEMINI_LANDING_IMAGE_COUNT || 4);
const MAX_LANDING_GENERATED_IMAGES =
  Number.isFinite(parsedLandingImageCount) && parsedLandingImageCount > 0 ? Math.floor(parsedLandingImageCount) : 4;

export type LandingImageMode = "svg" | "generated_images";

type GeminiPart = {
  text?: string;
  inlineData?: {
    mimeType?: string;
    data?: string;
  };
};

type GeminiGenerateResponse = {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
    finishReason?: string;
  }>;
  promptFeedback?: {
    blockReason?: string;
  };
  error?: {
    message?: string;
  };
  predictions?: unknown[];
};

export async function generateAssetWithGemini({
  adType,
  brief,
  revisionPrompt,
  previousAssetNote,
  landingImageMode = "svg",
}: {
  adType: AdType;
  brief: string;
  revisionPrompt?: string;
  previousAssetNote?: string;
  landingImageMode?: LandingImageMode;
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const finalPrompt = buildPrompt({ adType, brief, revisionPrompt, previousAssetNote, landingImageMode });
  if (adType === "landing-sites") {
    const pageCode = await generateLandingCode({
      apiKey,
      prompt: finalPrompt,
      brief,
      landingImageMode,
    });
    const zipBase64 = createZipBase64FromTextFiles([
      { name: "index.html", content: pageCode },
      {
        name: "README.txt",
        content: "AI generated landing page. Open index.html in browser or deploy with your hosting stack.",
      },
    ]);
    return {
      model: GEMINI_TEXT_MODEL,
      codeArchiveDataUrl: `data:application/zip;base64,${zipBase64}`,
      codeArchiveName: "landing-ai.zip",
    };
  }

  const imageBase64 = await generateBannerImage({ apiKey, prompt: finalPrompt });
  return {
    model: GEMINI_IMAGE_MODEL,
    bannerDataUrl: `data:image/png;base64,${imageBase64}`,
  };
}

async function generateLandingCode({
  apiKey,
  prompt,
  brief,
  landingImageMode,
}: {
  apiKey: string;
  prompt: string;
  brief: string;
  landingImageMode: LandingImageMode;
}) {
  const payload = await callGemini({
    apiKey,
    model: GEMINI_TEXT_MODEL,
    body: {
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `${prompt}\n\nReturn only a full HTML document for index.html (inline CSS/JS allowed).`,
            },
          ],
        },
      ],
    },
  });

  const parts = payload.candidates?.[0]?.content?.parts || [];
  const text = parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("\n")
    .trim();

  if (!text) {
    const blockReason = payload.promptFeedback?.blockReason;
    if (blockReason) {
      throw new Error(`Gemini blocked request: ${blockReason}`);
    }
    throw new Error("Gemini returned empty landing code");
  }

  const html = stripCodeFences(text);
  if (landingImageMode === "generated_images") {
    return await replacePlaceholderImagesWithGeneratedImages({ html, brief, apiKey });
  }
  return replacePlaceholderImagesWithInlineSvg(html);
}

async function generateBannerImage({ apiKey, prompt }: { apiKey: string; prompt: string }) {
  const model = GEMINI_IMAGE_MODEL.trim();
  if (model.startsWith("imagen-")) {
    const payload = await callImagenPredict({
      apiKey,
      model,
      prompt,
    });
    const extracted = extractImageBase64(payload);
    if (extracted) {
      return extracted;
    }
    throw buildNoImageError(payload);
  }

  // Retry once because flash-image can occasionally return text-only answers.
  const firstPayload = await callGemini({
    apiKey,
    model,
    body: {
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        responseModalities: ["IMAGE"],
        candidateCount: 1,
      },
    },
  });
  const firstImage = extractImageBase64(firstPayload);
  if (firstImage) {
    return firstImage;
  }

  const retryPayload = await callGemini({
    apiKey,
    model,
    body: {
      contents: [
        {
          role: "user",
          parts: [{ text: `${prompt}\n\nGenerate and include an actual image in output. Text explanation is optional.` }],
        },
      ],
      generationConfig: {
        responseModalities: ["IMAGE"],
        candidateCount: 1,
      },
    },
  });
  const retryImage = extractImageBase64(retryPayload);
  if (retryImage) {
    return retryImage;
  }

  throw buildNoImageError(retryPayload);
}

async function callGemini({
  apiKey,
  model,
  body,
}: {
  apiKey: string;
  model: string;
  body: Record<string, unknown>;
}) {
  const response = await fetch(`${GEMINI_BASE_URL}/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(body),
  });

  const payload = (await response.json()) as GeminiGenerateResponse;
  if (!response.ok) {
    const message = payload?.error?.message || "Gemini request failed";
    throw new Error(message);
  }

  return payload;
}

async function callImagenPredict({
  apiKey,
  model,
  prompt,
}: {
  apiKey: string;
  model: string;
  prompt: string;
}) {
  const response = await fetch(`${GEMINI_BASE_URL}/models/${encodeURIComponent(model)}:predict`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      instances: [{ prompt }],
      parameters: {
        sampleCount: 1,
      },
    }),
  });

  const payload = (await response.json()) as GeminiGenerateResponse;
  if (!response.ok) {
    const message = payload?.error?.message || "Imagen request failed";
    throw new Error(message);
  }

  return payload;
}

function buildPrompt({
  adType,
  brief,
  revisionPrompt,
  previousAssetNote,
  landingImageMode,
}: {
  adType: AdType;
  brief: string;
  revisionPrompt?: string;
  previousAssetNote?: string;
  landingImageMode: LandingImageMode;
}) {
  const typeLabel =
    adType === "landing-sites"
      ? "landing page"
      : adType === "social-banners"
      ? "social media banner"
      : "outdoor advertising banner";
  const revisionBlock = revisionPrompt
    ? `\nRevision request (must apply strictly):\n${revisionPrompt.trim()}`
    : "";
  const previousBlock = previousAssetNote ? `\nCurrent generated asset summary:\n${previousAssetNote}` : "";
  const extraForLanding =
    adType === "landing-sites"
      ? landingImageMode === "generated_images"
        ? "\nImportant for images: add meaningful alt text to every image. External placeholder links are allowed."
        : "\nImportant for images: do not use placeholder links (via.placeholder.com, placehold.co, dummyimage, picsum). Use inline SVG data URLs in img src."
      : "";
  const extraForBanners =
    adType === "landing-sites" ? "" : "\nReturn only the generated image without any textual explanation.";
  return `Create a ${typeLabel} based on this brief:\n${brief.trim()}${previousBlock}${revisionBlock}${extraForLanding}${extraForBanners}`;
}

function stripCodeFences(content: string) {
  const trimmed = content.trim();
  if (!trimmed.startsWith("```")) {
    return trimmed;
  }
  return trimmed.replace(/^```[a-zA-Z0-9]*\n?/, "").replace(/\n?```$/, "").trim();
}

function extractImageBase64(payload: GeminiGenerateResponse) {
  // Gemini multimodal format
  const parts = payload.candidates?.[0]?.content?.parts || [];
  const inlineData = parts.find((part) => Boolean(part.inlineData?.data))?.inlineData?.data;
  if (inlineData) {
    return inlineData;
  }

  // Imagen predict format can vary; try the common fields.
  const predictions = Array.isArray(payload.predictions) ? payload.predictions : [];
  for (const item of predictions) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const obj = item as Record<string, unknown>;
    if (typeof obj.bytesBase64Encoded === "string" && obj.bytesBase64Encoded.length > 0) {
      return obj.bytesBase64Encoded;
    }
    if (typeof obj.imageBytes === "string" && obj.imageBytes.length > 0) {
      return obj.imageBytes;
    }
    if (Array.isArray(obj.images)) {
      for (const imageItem of obj.images) {
        if (!imageItem || typeof imageItem !== "object") {
          continue;
        }
        const imageObj = imageItem as Record<string, unknown>;
        if (typeof imageObj.bytesBase64Encoded === "string" && imageObj.bytesBase64Encoded.length > 0) {
          return imageObj.bytesBase64Encoded;
        }
        if (typeof imageObj.imageBytes === "string" && imageObj.imageBytes.length > 0) {
          return imageObj.imageBytes;
        }
      }
    }
  }

  return "";
}

function extractTextFromPayload(payload: GeminiGenerateResponse) {
  const parts = payload.candidates?.[0]?.content?.parts || [];
  return parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("\n")
    .trim();
}

function buildNoImageError(payload: GeminiGenerateResponse) {
  const text = extractTextFromPayload(payload);
  const blockReason = payload.promptFeedback?.blockReason;
  const details = text || (blockReason ? `Gemini blocked request: ${blockReason}` : "Model returned non-image response");
  return new Error(`GEMINI_NO_IMAGE_OUTPUT: ${details}`);
}

function replacePlaceholderImagesWithInlineSvg(html: string) {
  const placeholderPattern = /(via\.placeholder\.com|placehold\.co|dummyimage\.com|picsum\.photos|loremflickr\.com)/i;
  const imgTagRegex = /<img\b([^>]*?)>/gi;

  return html.replace(imgTagRegex, (fullTag, attrs: string) => {
    const srcMatch = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!srcMatch?.[1] || !placeholderPattern.test(srcMatch[1])) {
      return fullTag;
    }

    const altMatch = attrs.match(/\balt\s*=\s*["']([^"']+)["']/i);
    const label = sanitizeSvgText(altMatch?.[1] || "Generated Visual");
    const svgDataUrl = buildInlineSvgDataUrl(label);
    const nextAttrs = attrs.replace(/\bsrc\s*=\s*["'][^"']+["']/i, `src="${svgDataUrl}"`);
    return `<img${nextAttrs}>`;
  });
}

async function replacePlaceholderImagesWithGeneratedImages({
  html,
  brief,
  apiKey,
}: {
  html: string;
  brief: string;
  apiKey: string;
}) {
  const placeholderPattern = /(via\.placeholder\.com|placehold\.co|dummyimage\.com|picsum\.photos|loremflickr\.com)/i;
  const imgTagRegex = /<img\b([^>]*?)>/gi;
  const source = html;
  const matches = Array.from(source.matchAll(imgTagRegex));
  const replacements: Array<{ start: number; end: number; replacement: string }> = [];
  let generatedCount = 0;

  for (const match of matches) {
    const fullTag = match[0];
    const attrs = match[1] || "";
    const start = match.index;
    if (typeof start !== "number") {
      continue;
    }

    const srcMatch = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!srcMatch?.[1] || !placeholderPattern.test(srcMatch[1])) {
      continue;
    }

    const altMatch = attrs.match(/\balt\s*=\s*["']([^"']+)["']/i);
    const imageLabel = sanitizeSvgText(altMatch?.[1] || "Маркетингове зображення");
    let replacementSrc = buildInlineSvgDataUrl(imageLabel);

    if (generatedCount < Math.max(1, MAX_LANDING_GENERATED_IMAGES)) {
      try {
        const imagePrompt = buildLandingImagePrompt({ brief, imageLabel, imageIndex: generatedCount + 1 });
        const imageBase64 = await generateBannerImage({ apiKey, prompt: imagePrompt });
        replacementSrc = `data:image/png;base64,${imageBase64}`;
        generatedCount += 1;
      } catch {
        // Fallback to inline SVG for this single image, do not fail entire landing.
      }
    }

    const nextAttrs = attrs.replace(/\bsrc\s*=\s*["'][^"']+["']/i, `src="${replacementSrc}"`);
    const replacement = `<img${nextAttrs}>`;
    replacements.push({ start, end: start + fullTag.length, replacement });
  }

  if (replacements.length === 0) {
    return html;
  }

  let result = source;
  for (const item of replacements.sort((a, b) => b.start - a.start)) {
    result = `${result.slice(0, item.start)}${item.replacement}${result.slice(item.end)}`;
  }
  return result;
}

function buildLandingImagePrompt({
  brief,
  imageLabel,
  imageIndex,
}: {
  brief: string;
  imageLabel: string;
  imageIndex: number;
}) {
  return [
    "Create a clean commercial image for a marketing landing page.",
    `Brief context: ${brief.trim()}`,
    `Image role: ${imageLabel}`,
    `Image number: ${imageIndex}`,
    "No text, no logos, no watermarks. Realistic style. 16:9 composition.",
  ].join("\n");
}

function buildInlineSvgDataUrl(label: string) {
  const safeLabel = sanitizeSvgText(label);
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">',
    "<defs>",
    '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
    '<stop offset="0%" stop-color="#dbeafe" />',
    '<stop offset="100%" stop-color="#bfdbfe" />',
    "</linearGradient>",
    "</defs>",
    '<rect width="1200" height="630" fill="url(#g)" />',
    '<rect x="80" y="80" width="1040" height="470" rx="28" fill="#ffffff" opacity="0.9" />',
    '<circle cx="250" cy="250" r="90" fill="#93c5fd" />',
    '<rect x="390" y="180" width="620" height="46" rx="12" fill="#1d4ed8" opacity="0.2" />',
    '<rect x="390" y="250" width="470" height="34" rx="10" fill="#1d4ed8" opacity="0.15" />',
    `<text x="390" y="360" font-family="Arial, sans-serif" font-size="44" fill="#1e3a8a">${safeLabel}</text>`,
    "</svg>",
  ].join("");

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function sanitizeSvgText(input: string) {
  return input
    .replace(/[<>&"]/g, "")
    .trim()
    .slice(0, 80) || "Generated Visual";
}
