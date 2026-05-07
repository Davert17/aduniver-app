import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { trackClickFromRequest } from "@/lib/click-tracking";
import { LandingSiteAd } from "@/models/LandingSiteAd";
import { SocialBannerAd } from "@/models/SocialBannerAd";

type Props = {
  params: Promise<{ token: string }>;
};

export async function GET(request: Request, { params }: Props) {
  const { token } = await params;
  const normalizedToken = token.trim();
  if (!normalizedToken) {
    return NextResponse.json({ message: "Tracking token is required" }, { status: 400 });
  }

  await connectToDatabase();

  const landingAd = await LandingSiteAd.findOne({ trackingToken: normalizedToken }).lean();
  if (landingAd?.adLink) {
    await trackClickFromRequest(request, {
      adId: landingAd._id.toString(),
      adType: "landing-sites",
      ownerEmail: landingAd.owner,
      trackingToken: normalizedToken,
      targetUrl: landingAd.adLink,
      platform: "landing",
    });
    return NextResponse.redirect(landingAd.adLink);
  }

  const socialAd = await SocialBannerAd.findOne({ trackingToken: normalizedToken }).lean();
  if (socialAd?.adLink) {
    await trackClickFromRequest(request, {
      adId: socialAd._id.toString(),
      adType: "social-banners",
      ownerEmail: socialAd.owner,
      trackingToken: normalizedToken,
      targetUrl: socialAd.adLink,
      platform: socialAd.platform || "social",
    });
    return NextResponse.redirect(socialAd.adLink);
  }

  return NextResponse.json({ message: "Tracking link not found" }, { status: 404 });
}
