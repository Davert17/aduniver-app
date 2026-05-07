"use client";

import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { GridColDef } from "@mui/x-data-grid";
import AdsGrid from "@/components/ads/ads-grid";
import type { UserRole } from "@/lib/constants/roles";
import { CREATE_ALLOWED_ROLES } from "@/lib/ads-permissions";
import {
  SOCIAL_BANNER_MODE_LABELS,
  type SocialBannerMode,
  SOCIAL_BANNER_PLACEMENT_LABELS,
  type SocialBannerPlacementOption,
  SOCIAL_BANNER_PLATFORM_LABELS,
  type SocialBannerPlatform,
} from "@/lib/social-banners";
import { buildTrackingPath } from "@/lib/tracking";

export type SocialBannerRow = {
  id: string;
  campaignName: string;
  bannerMode: SocialBannerMode;
  platform: SocialBannerPlatform | "";
  placementTargets: SocialBannerPlacementOption[];
  adLink: string;
  trackingToken: string;
  targetAudienceDescription: string;
  assignedAccountScope: "owner" | "technical" | "";
  assignedAccountProvider: string;
  assignedAccountId: string;
  assignedAccountLabel: string;
  bannerUrl: string;
  owner: string;
  status: string;
};

type Props = {
  rows: SocialBannerRow[];
  userRole: UserRole;
};

const columns: GridColDef<SocialBannerRow>[] = [
  { field: "campaignName", headerName: "Кампанія", flex: 1, minWidth: 200 },
  {
    field: "bannerMode",
    headerName: "Режим",
    flex: 0.9,
    minWidth: 140,
    renderCell: ({ row }) => <Typography variant="body2">{SOCIAL_BANNER_MODE_LABELS[row.bannerMode]}</Typography>,
  },
  {
    field: "platform",
    headerName: "Платформа",
    flex: 0.8,
    minWidth: 160,
    renderCell: ({ row }) => {
      if (row.bannerMode === "self_host") {
        return (
          <Typography variant="body2" color="text.secondary">
            -
          </Typography>
        );
      }

      const platformLabel = row.platform ? SOCIAL_BANNER_PLATFORM_LABELS[row.platform] : "-";
      return <Typography variant="body2">{platformLabel}</Typography>;
    },
  },
  {
    field: "placementTargets",
    headerName: "Розмістити на",
    flex: 1,
    minWidth: 220,
    sortable: false,
    renderCell: ({ row }) => {
      if (row.bannerMode === "self_host" || row.placementTargets.length === 0) {
        return (
          <Typography variant="body2" color="text.secondary">
            -
          </Typography>
        );
      }
      const label = row.placementTargets.map((target) => SOCIAL_BANNER_PLACEMENT_LABELS[target]).join(", ");
      return <Typography variant="body2">{label}</Typography>;
    },
  },
  {
    field: "adLink",
    headerName: "Рекламне посилання",
    flex: 1,
    minWidth: 220,
    renderCell: ({ row }) =>
      row.bannerMode === "turnkey" && row.adLink ? (
        <Typography variant="body2" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
          {row.adLink}
        </Typography>
      ) : (
        <Typography variant="body2" color="text.secondary">
          -
        </Typography>
      ),
  },
  {
    field: "trackingToken",
    headerName: "Трекінг",
    flex: 1,
    minWidth: 210,
    renderCell: ({ row }) =>
      row.bannerMode === "turnkey" && row.trackingToken ? (
        <Button component={Link} href={buildTrackingPath(row.trackingToken)} target="_blank" size="small">
          {buildTrackingPath(row.trackingToken)}
        </Button>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Немає
        </Typography>
      ),
  },
  {
    field: "targetAudienceDescription",
    headerName: "Опис таргет аудиторіїї",
    flex: 1,
    minWidth: 240,
    renderCell: ({ row }) =>
      row.bannerMode === "turnkey" && row.targetAudienceDescription ? (
        <Typography variant="body2" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
          {row.targetAudienceDescription}
        </Typography>
      ) : (
        <Typography variant="body2" color="text.secondary">
          -
        </Typography>
      ),
  },
  {
    field: "assignedAccountLabel",
    headerName: "Призначений акаунт",
    flex: 1,
    minWidth: 220,
    renderCell: ({ row }) => {
      if (row.bannerMode !== "turnkey" || !row.assignedAccountLabel) {
        return (
          <Typography variant="body2" color="text.secondary">
            -
          </Typography>
        );
      }
      return <Typography variant="body2">{row.assignedAccountLabel}</Typography>;
    },
  },
  {
    field: "bannerUrl",
    headerName: "Банер",
    flex: 1,
    minWidth: 220,
    sortable: false,
    filterable: false,
    renderCell: ({ row }) => {
      if (!row.bannerUrl) {
        return (
          <Typography variant="body2" color="text.secondary">
            Не завантажено
          </Typography>
        );
      }

      return (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Box
            component="img"
            src={row.bannerUrl}
            alt={row.campaignName}
            sx={{ width: 140, height: 56, objectFit: "cover", borderRadius: 1, border: "1px solid", borderColor: "divider" }}
          />
          <Button
            size="small"
            variant="outlined"
            onClick={() => downloadBanner(row.bannerUrl, row.campaignName)}
          >
            Скачати
          </Button>
        </Stack>
      );
    },
  },
  { field: "owner", headerName: "Власник (client)", flex: 1, minWidth: 200 },
  { field: "status", headerName: "Статус", flex: 0.8, minWidth: 130 },
  {
    field: "actions",
    headerName: "Дії",
    minWidth: 140,
    sortable: false,
    filterable: false,
    renderCell: (params) => (
      <Button component={Link} href={`/ads/social-banners/${params.row.id}/edit`} size="small">
        Редагувати
      </Button>
    ),
  },
];

export default function SocialBannersTable({ rows, userRole }: Props) {
  return (
    <Stack spacing={1.5} sx={{ height: "100%" }}>
      {CREATE_ALLOWED_ROLES.has(userRole) ? (
        <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
          <Button component={Link} href="/ads/social-banners/new" variant="contained">
            {userRole === "client" ? "Створити заявку" : "Створити рекламу"}
          </Button>
        </Stack>
      ) : null}
      <AdsGrid rows={rows} columns={columns} />
    </Stack>
  );
}

function downloadBanner(bannerUrl: string, campaignName: string) {
  const link = document.createElement("a");
  link.href = bannerUrl;
  link.download = buildBannerFileName(campaignName, bannerUrl);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function buildBannerFileName(campaignName: string, bannerUrl: string) {
  const normalizedName = campaignName.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-_]/g, "");
  const safeName = normalizedName || "social-banner";
  const extension = detectBannerExtension(bannerUrl);
  return `${safeName}.${extension}`;
}

function detectBannerExtension(bannerUrl: string) {
  if (bannerUrl.startsWith("data:image/png")) {
    return "png";
  }
  if (bannerUrl.startsWith("data:image/webp")) {
    return "webp";
  }
  if (bannerUrl.startsWith("data:image/gif")) {
    return "gif";
  }
  if (bannerUrl.startsWith("data:image/jpeg")) {
    return "jpg";
  }
  return "png";
}
