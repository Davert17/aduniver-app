import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { canAssignRequest, canEditRequestByRole } from "@/lib/ad-requests";
import { connectToDatabase } from "@/lib/db";
import { generateAssetWithGemini } from "@/lib/gemini-ai";
import { AdRequest } from "@/models/AdRequest";

const aiGenerateSchema = z.object({
  requestId: z.string().trim().min(1),
  brief: z.string().trim().min(10).max(8000),
  revisionPrompt: z.string().trim().min(5).max(8000).optional(),
  landingImageMode: z.enum(["svg", "generated_images"]).optional(),
});

type LeanRequest = {
  _id: { toString: () => string };
  adType: "landing-sites" | "outdoor-screens" | "social-banners";
  ownerUserId: { toString: () => string };
  assigneeUserId?: { toString: () => string };
  payload: Record<string, unknown>;
};

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !session.user.role) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = aiGenerateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  await connectToDatabase();
  const requestRecord = (await AdRequest.findById(parsed.data.requestId).lean()) as LeanRequest | null;
  if (!requestRecord) {
    return NextResponse.json({ message: "Request not found" }, { status: 404 });
  }

  const isOwnerClient = session.user.role === "client" && requestRecord.ownerUserId.toString() === session.user.id;
  const isAssignee = requestRecord.assigneeUserId?.toString() === session.user.id;
  const canEditRequest = canAssignRequest(session.user.role) || (canEditRequestByRole(session.user.role) && isAssignee);
  if (!isOwnerClient && !canEditRequest) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const payload = { ...(requestRecord.payload || {}) };
  const hasGeneratedAsset = payload.aiIsGenerated === true;
  const wantsRevision = Boolean(parsed.data.revisionPrompt && parsed.data.revisionPrompt.trim().length > 0);
  const aiRevisionUsed = payload.aiRevisionUsed === true;

  if (wantsRevision && !hasGeneratedAsset) {
    return NextResponse.json({ message: "Спочатку згенеруйте файл за брифом." }, { status: 400 });
  }
  if (wantsRevision && aiRevisionUsed) {
    return NextResponse.json({ message: "Ліміт правок вичерпано (доступна лише одна правка)." }, { status: 400 });
  }
  if (!wantsRevision && hasGeneratedAsset) {
    return NextResponse.json({ message: "Файл вже згенеровано. Для оновлення використайте одну правку." }, { status: 400 });
  }

  const previousAssetNote =
    requestRecord.adType === "landing-sites"
      ? payload.codeArchiveName
        ? `Archive name: ${String(payload.codeArchiveName)}`
        : ""
      : payload.bannerUrl
      ? "Banner is already generated."
      : "";
  const landingImageMode =
    requestRecord.adType === "landing-sites"
      ? parsed.data.landingImageMode ||
        (payload.aiLandingImageMode === "generated_images" ? "generated_images" : "svg")
      : undefined;

  try {
    const generated = await generateAssetWithGemini({
      adType: requestRecord.adType,
      brief: parsed.data.brief,
      revisionPrompt: parsed.data.revisionPrompt,
      previousAssetNote,
      landingImageMode,
    });

    const nextPayload: Record<string, unknown> = {
      ...payload,
      aiBrief: parsed.data.brief,
      aiRevisionPrompt: parsed.data.revisionPrompt || "",
      aiRevisionUsed: wantsRevision ? true : false,
      aiGeneratedAt: new Date(),
      aiGeneratorModel: generated.model,
      aiIsGenerated: true,
    };

    if (requestRecord.adType === "landing-sites") {
      nextPayload.aiLandingImageMode = landingImageMode || "svg";
      nextPayload.codeArchiveData = generated.codeArchiveDataUrl;
      nextPayload.codeArchiveName = generated.codeArchiveName || "landing-ai.zip";
    } else {
      nextPayload.bannerUrl = generated.bannerDataUrl;
    }

    const updated = await AdRequest.findByIdAndUpdate(
      requestRecord._id,
      { $set: { payload: nextPayload } },
      { new: true }
    ).lean();

    return NextResponse.json({
      request: {
        id: updated?._id.toString() || requestRecord._id.toString(),
        payload: updated?.payload || nextPayload,
      },
    });
  } catch (error) {
    const message = toErrorMessage(error);
    const status = resolveErrorStatus(message);
    return NextResponse.json({ message }, { status });
  }
}

function toErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    if (error.message.startsWith("GEMINI_NO_IMAGE_OUTPUT:")) {
      const details = error.message.replace("GEMINI_NO_IMAGE_OUTPUT:", "").trim();
      return `Gemini не повернув зображення (повернув текст). Спробуйте ще раз або змініть бриф. Деталі: ${details}`;
    }
    return error.message;
  }
  return "Не вдалося виконати AI генерацію.";
}

function resolveErrorStatus(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes("gemini_api_key")) {
    return 400;
  }
  if (normalized.includes("gemini_no_image_output")) {
    return 422;
  }
  if (normalized.includes("quota") || normalized.includes("billing")) {
    return 402;
  }
  if (normalized.includes("gemini") || normalized.includes("generativelanguage")) {
    return 502;
  }
  return 500;
}
