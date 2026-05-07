import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { ROLES } from "@/lib/constants/roles";
import { User } from "@/models/User";
import { Billboard } from "@/models/Billboard";
import { LandingSiteAd } from "@/models/LandingSiteAd";
import { OutdoorScreenAd } from "@/models/OutdoorScreenAd";
import { SocialBannerAd } from "@/models/SocialBannerAd";

function isAuthorizedSetupRequest(request: Request) {
  const token = request.headers.get("x-setup-token");
  return Boolean(token && process.env.SETUP_TOKEN && token === process.env.SETUP_TOKEN);
}

export async function POST(request: Request) {
  if (!isAuthorizedSetupRequest(request)) {
    return NextResponse.json(
      { message: "Unauthorized setup request. Provide valid x-setup-token header." },
      { status: 401 }
    );
  }

  await connectToDatabase();

  const demoUsers = [
    {
      name: "System Admin",
      email: process.env.SEED_ADMIN_EMAIL || "admin@aduniver.local",
      role: "admin" as const,
      password: process.env.SEED_ADMIN_PASSWORD || "Admin12345!",
    },
    {
      name: "Acme Client",
      email: "client@aduniver.local",
      role: "client" as const,
      company: "Acme LLC",
      balance: 8000,
      password: "client12345!",
    },
    {
      name: "Nova Client",
      email: "client2@aduniver.local",
      role: "client" as const,
      company: "Nova LLC",
      balance: 6500,
      password: "client212345!",
    },
    {
      name: "Project Manager",
      email: "manager@aduniver.local",
      role: "manager" as const,
      password: "manager12345!",
    },
    {
      name: "Web Developer",
      email: "developer@aduniver.local",
      role: "developer" as const,
      password: "developer12345!",
    },
    {
      name: "Creative Designer",
      email: "designer@aduniver.local",
      role: "designer" as const,
      password: "designer12345!",
    },
  ];

  const createdEmails: string[] = [];

  for (const demoUser of demoUsers) {
    if (!ROLES.includes(demoUser.role)) {
      continue;
    }

    const existing = await User.findOne({ email: demoUser.email.toLowerCase() }).lean();
    if (existing) {
      continue;
    }

    const password = demoUser.password;

    const passwordHash = await hash(password, 12);
    await User.create({
      ...demoUser,
      email: demoUser.email.toLowerCase(),
      passwordHash,
      isActive: true,
    });

    createdEmails.push(demoUser.email.toLowerCase());
  }

  await User.updateMany({ role: "client", balance: { $exists: false } }, { $set: { balance: 0 } });

  if ((await LandingSiteAd.countDocuments()) === 0) {
    await LandingSiteAd.insertMany([
      {
        projectName: "Promo Landing: Summer Sale",
        domain: "summer-sale.example.com",
        owner: "manager@aduniver.local",
        budget: 1800,
        status: "In Progress",
      },
      {
        projectName: "Product Teaser Landing",
        domain: "teaser-launch.example.com",
        owner: "developer@aduniver.local",
        budget: 2500,
        status: "Draft",
      },
    ]);
  }

  if ((await Billboard.countDocuments()) === 0) {
    await Billboard.insertMany([
      {
        code: "KYV-LED-014",
        title: "Хрещатик LED #14",
        city: "Kyiv",
        address: "вул. Хрещатик, 24",
        dayPrice: 1000,
        ipAddress: "10.11.14.24",
        accessToken: "bb_kyiv_14_access",
        latitude: 50.448911,
        longitude: 30.522824,
        isActive: true,
      },
      {
        code: "LV-OUT-022",
        title: "ТРЦ Вхід #22",
        city: "Lviv",
        address: "просп. Чорновола, 57",
        dayPrice: 1000,
        ipAddress: "10.31.22.57",
        accessToken: "bb_lviv_22_access",
        latitude: 49.84865,
        longitude: 24.023025,
        isActive: true,
      },
    ]);
  }

  await Billboard.updateMany({}, { $set: { dayPrice: 1000 } });

  const billboards = await Billboard.find().select({ _id: 1, code: 1, city: 1 }).lean();
  const billboardByCode = new Map(billboards.map((billboard) => [billboard.code, billboard]));

  if ((await OutdoorScreenAd.countDocuments()) === 0) {
    const kyivBillboard = billboardByCode.get("KYV-LED-014");
    const lvivBillboard = billboardByCode.get("LV-OUT-022");
    await OutdoorScreenAd.insertMany([
      {
        campaignName: "Downtown LED Campaign",
        city: kyivBillboard?.city || "Kyiv",
        screenCode: "KYV-LED-014",
        billboardId: kyivBillboard?._id,
        owner: "manager@aduniver.local",
        status: "Booked",
      },
      {
        campaignName: "Mall Entrance Banner",
        city: lvivBillboard?.city || "Lviv",
        screenCode: "LV-OUT-022",
        billboardId: lvivBillboard?._id,
        owner: "client@aduniver.local",
        status: "Draft",
      },
    ]);
  }

  if ((await SocialBannerAd.countDocuments()) === 0) {
    await SocialBannerAd.insertMany([
      {
        campaignName: "Facebook Story Bundle",
        bannerMode: "turnkey",
        platform: "facebook",
        placementTargets: ["facebook", "instagram"],
        owner: "designer@aduniver.local",
        status: "Review",
      },
      {
        campaignName: "Google Ads Video Promo",
        bannerMode: "turnkey",
        platform: "google_ads",
        placementTargets: ["youtube"],
        owner: "manager@aduniver.local",
        status: "Published",
      },
    ]);
  }

  return NextResponse.json({
    message: "Seed completed",
    createdEmails,
    credentials: {
      admin: { email: process.env.SEED_ADMIN_EMAIL || "admin@aduniver.local", password: process.env.SEED_ADMIN_PASSWORD || "Admin12345!" },
      client: { email: "client@aduniver.local", password: "client12345!" },
      client2: { email: "client2@aduniver.local", password: "client212345!" },
      manager: { email: "manager@aduniver.local", password: "manager12345!" },
      developer: { email: "developer@aduniver.local", password: "developer12345!" },
      designer: { email: "designer@aduniver.local", password: "designer12345!" },
    },
  });
}
