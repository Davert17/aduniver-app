"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { canManageAllAdAccounts, type AdAccountOptionDto } from "@/lib/ad-accounts";
import type { UserRole } from "@/lib/constants/roles";
import { EDITABLE_FIELDS_BY_ROLE } from "@/lib/ads-permissions";
import type { OwnerOption } from "@/lib/owner-options";
import {
  SOCIAL_BANNER_PLACEMENT_OPTIONS,
  SOCIAL_BANNER_PLACEMENT_LABELS,
  type SocialBannerPlacementOption,
  getPlacementOptionsByPlatform,
  SOCIAL_BANNER_MODE_LABELS,
  SOCIAL_BANNER_MODES,
  type SocialBannerMode,
  SOCIAL_BANNER_PLATFORM_LABELS,
  SOCIAL_BANNER_PLATFORMS,
  type SocialBannerPlatform,
} from "@/lib/social-banners";
import { buildTrackingPath } from "@/lib/tracking";

type SocialBannerFormData = {
  campaignName: string;
  bannerMode: SocialBannerMode;
  platform: SocialBannerPlatform | "";
  placementTargets: SocialBannerPlacementOption[];
  adLink: string;
  trackingToken: string;
  targetAudienceDescription: string;
  assignedAccountScope: "owner" | "technical";
  assignedAccountId: string;
  bannerUrl: string;
  owner: string;
  status: string;
  description: string;
};

type Props = {
  mode: "create" | "edit";
  userRole: UserRole;
  userEmail: string;
  ownerOptions: OwnerOption[];
  accountOptions: AdAccountOptionDto[];
  adId?: string;
  initialData?: SocialBannerFormData;
};

const defaultData: SocialBannerFormData = {
  campaignName: "",
  bannerMode: "self_host",
  platform: "",
  placementTargets: [],
  adLink: "",
  trackingToken: "",
  targetAudienceDescription: "",
  assignedAccountScope: "owner",
  assignedAccountId: "",
  bannerUrl: "",
  owner: "",
  status: "Draft",
  description: "",
};

export default function SocialBannerEditor({ mode, userRole, userEmail, ownerOptions, accountOptions, adId, initialData }: Props) {
  const router = useRouter();
  const [formData, setFormData] = useState<SocialBannerFormData>(() => {
    const baseData = initialData || { ...defaultData, owner: userRole === "client" ? userEmail : ownerOptions[0]?.email || "" };
    const bannerMode: SocialBannerMode = baseData.bannerMode || (baseData.platform ? "turnkey" : "self_host");
    const platform = bannerMode === "turnkey" ? baseData.platform : "";
    const placementTargets =
      bannerMode === "turnkey"
        ? normalizePlacementTargetsByPlatform(baseData.placementTargets, platform)
        : [];
    return {
      ...baseData,
      bannerMode,
      platform,
      placementTargets,
      adLink: bannerMode === "turnkey" ? baseData.adLink : "",
      trackingToken: bannerMode === "turnkey" ? baseData.trackingToken : "",
      targetAudienceDescription: bannerMode === "turnkey" ? baseData.targetAudienceDescription : "",
      assignedAccountScope: bannerMode === "turnkey" ? baseData.assignedAccountScope : "owner",
      assignedAccountId: bannerMode === "turnkey" ? baseData.assignedAccountId : "",
    };
  });
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const editableFields = new Set(EDITABLE_FIELDS_BY_ROLE["social-banners"][userRole]);
  const canManageAccounts = canManageAllAdAccounts(userRole);
  const selectedOwnerValue = userRole === "client" ? userEmail : formData.owner;
  const ownerSelectOptions = mergeOwnerOptions(ownerOptions, selectedOwnerValue);
  const assignableAccountOptions = getAssignableAccountOptions({
    accountOptions,
    platform: formData.platform,
    ownerEmail: selectedOwnerValue,
    assignedScope: formData.assignedAccountScope,
    canManageAccounts,
  });

  const canEditBanner = mode === "create" || (mode === "edit" && editableFields.has("bannerUrl"));

  async function handleBannerUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("Можна завантажити лише зображення або GIF.");
      return;
    }

    try {
      const dataUrl = await readAsDataUrl(file);
      setFormData((prev) => ({ ...prev, bannerUrl: dataUrl }));
    } catch {
      setError("Не вдалося завантажити файл.");
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (userRole !== "client" && !formData.owner) {
      setError("Оберіть власника зі списку клієнтів.");
      return;
    }

    setIsSaving(true);

    const normalizedSocialData = {
      campaignName: formData.campaignName,
      bannerMode: formData.bannerMode,
      platform: formData.bannerMode === "turnkey" ? formData.platform || undefined : undefined,
      placementTargets:
        formData.bannerMode === "turnkey"
          ? normalizePlacementTargetsByPlatform(formData.placementTargets, formData.platform)
          : undefined,
      adLink: formData.bannerMode === "turnkey" && formData.adLink.trim() ? formData.adLink.trim() : undefined,
      targetAudienceDescription:
        formData.bannerMode === "turnkey" && formData.targetAudienceDescription.trim()
          ? formData.targetAudienceDescription.trim()
          : undefined,
      assignedAccountScope:
        formData.bannerMode === "turnkey" && formData.assignedAccountId
          ? (userRole === "client" ? "owner" : formData.assignedAccountScope)
          : undefined,
      assignedAccountId: formData.bannerMode === "turnkey" && formData.assignedAccountId ? formData.assignedAccountId : undefined,
      bannerUrl: formData.bannerUrl,
      owner: userRole === "client" ? userEmail : formData.owner,
      status: formData.status,
    };

    if (formData.bannerMode === "turnkey" && !formData.platform) {
      setError("Для режиму \"Під ключ\" оберіть платформу.");
      setIsSaving(false);
      return;
    }

    if (formData.bannerMode === "turnkey" && normalizedSocialData.placementTargets && normalizedSocialData.placementTargets.length === 0) {
      setError("Оберіть хоча б один пункт у полі \"Розмістити на\".");
      setIsSaving(false);
      return;
    }

    if (formData.bannerMode === "turnkey" && formData.assignedAccountId && assignableAccountOptions.length === 0) {
      setError("Оберіть доступний акаунт для призначення.");
      setIsSaving(false);
      return;
    }

    const response =
      mode === "create" && userRole === "client"
        ? await fetch("/api/ad-requests", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              adType: "social-banners",
              description: formData.description,
              data: {
                campaignName: normalizedSocialData.campaignName,
                bannerMode: normalizedSocialData.bannerMode,
                platform: normalizedSocialData.platform,
                placementTargets: normalizedSocialData.placementTargets,
                adLink: normalizedSocialData.adLink,
                targetAudienceDescription: normalizedSocialData.targetAudienceDescription,
                assignedAccountScope: normalizedSocialData.assignedAccountScope,
                assignedAccountId: normalizedSocialData.assignedAccountId,
                bannerUrl: normalizedSocialData.bannerUrl,
              },
            }),
          })
        : mode === "create"
        ? await fetch("/api/ads/social-banners", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(normalizedSocialData),
          })
        : await fetch("/api/ads/social-banners", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: adId, changes: normalizedSocialData }),
          });

    if (!response.ok) {
      setError(await readError(response, "Не вдалося зберегти зміни."));
      setIsSaving(false);
      return;
    }

    router.push(mode === "create" && userRole === "client" ? "/requests" : "/ads/social-banners");
    router.refresh();
  }

  return (
    <Paper sx={{ p: 3, maxWidth: 760, mx: "auto", bgcolor: "rgba(255,255,255,0.9)", backdropFilter: "blur(6px)" }}>
      <Stack spacing={2.5} component="form" onSubmit={handleSubmit}>
        <Typography variant="h6">
          {mode === "create" ? (userRole === "client" ? "Створення заявки на соц-банер" : "Створення соц-банера") : "Редагування соц-банера"}
        </Typography>
        {error ? <Alert severity="error">{error}</Alert> : null}

        <TextField
          label="Кампанія"
          value={formData.campaignName}
          onChange={(event) => setFormData((prev) => ({ ...prev, campaignName: event.target.value }))}
          disabled={mode === "edit" && !editableFields.has("campaignName")}
          required
        />
        <Box>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            Режим банера
          </Typography>
          <ToggleButtonGroup
            color="primary"
            value={formData.bannerMode}
            exclusive
            onChange={(_event, value: SocialBannerMode | null) => {
              if (!value) {
                return;
              }
              setFormData((prev) => ({
                ...prev,
                bannerMode: value,
                platform: value === "turnkey" ? prev.platform || "facebook" : "",
                placementTargets:
                  value === "turnkey"
                    ? normalizePlacementTargetsByPlatform(prev.placementTargets, prev.platform || "facebook")
                    : [],
                adLink: value === "turnkey" ? prev.adLink : "",
                trackingToken: value === "turnkey" ? prev.trackingToken : "",
                targetAudienceDescription: value === "turnkey" ? prev.targetAudienceDescription : "",
                assignedAccountScope: value === "turnkey" ? prev.assignedAccountScope : "owner",
                assignedAccountId:
                  value === "turnkey"
                    ? normalizeAssignedAccountId({
                        accountId: prev.assignedAccountId,
                        options: getAssignableAccountOptions({
                          accountOptions,
                          platform: prev.platform || "facebook",
                          ownerEmail: selectedOwnerValue,
                          assignedScope: prev.assignedAccountScope,
                          canManageAccounts,
                        }),
                      })
                    : "",
              }));
            }}
            disabled={mode === "edit" && !editableFields.has("bannerMode")}
            size="small"
          >
            {SOCIAL_BANNER_MODES.map((bannerMode) => (
              <ToggleButton key={bannerMode} value={bannerMode}>
                {SOCIAL_BANNER_MODE_LABELS[bannerMode]}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Box>
        {formData.bannerMode === "turnkey" ? (
          <>
            <TextField
              label="Платформа"
              value={formData.platform}
              onChange={(event) =>
                setFormData((prev) => {
                  const nextPlatform = event.target.value as SocialBannerPlatform;
                  const nextAssignableOptions = getAssignableAccountOptions({
                    accountOptions,
                    platform: nextPlatform,
                    ownerEmail: selectedOwnerValue,
                    assignedScope: prev.assignedAccountScope,
                    canManageAccounts,
                  });
                  return {
                    ...prev,
                    platform: nextPlatform,
                    placementTargets: normalizePlacementTargetsByPlatform(prev.placementTargets, nextPlatform),
                    assignedAccountId: normalizeAssignedAccountId({
                      accountId: prev.assignedAccountId,
                      options: nextAssignableOptions,
                    }),
                  };
                })
              }
              disabled={mode === "edit" && !editableFields.has("platform")}
              required
              select
            >
              {SOCIAL_BANNER_PLATFORMS.map((platform) => (
                <MenuItem key={platform} value={platform}>
                  {SOCIAL_BANNER_PLATFORM_LABELS[platform]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Розмістити на"
              value={formData.placementTargets}
              onChange={(event) =>
                setFormData((prev) => ({
                  ...prev,
                  placementTargets: normalizePlacementTargetsByPlatform(
                    toPlacementTargetsValue(event.target.value),
                    prev.platform
                  ),
                }))
              }
              disabled={mode === "edit" && !editableFields.has("placementTargets")}
              required
              slotProps={{
                select: {
                  multiple: true,
                  renderValue: (selected: unknown) =>
                    toPlacementTargetsValue(selected).map((option) => SOCIAL_BANNER_PLACEMENT_LABELS[option]).join(", "),
                },
              }}
              select
            >
              {getPlacementOptionsByPlatform(formData.platform).map((placement) => (
                <MenuItem key={placement} value={placement}>
                  {SOCIAL_BANNER_PLACEMENT_LABELS[placement]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Рекламне посилання"
              value={formData.adLink}
              onChange={(event) => setFormData((prev) => ({ ...prev, adLink: event.target.value }))}
              disabled={mode === "edit" && !editableFields.has("adLink")}
            />
            {formData.trackingToken ? (
              <TextField
                label="Трекінгове посилання"
                value={buildTrackingPath(formData.trackingToken)}
                slotProps={{ input: { readOnly: true } }}
                helperText="Посилання для відстеження кліків."
              />
            ) : null}
            <TextField
              label="Опис таргет аудиторіїї"
              value={formData.targetAudienceDescription}
              onChange={(event) => setFormData((prev) => ({ ...prev, targetAudienceDescription: event.target.value }))}
              disabled={mode === "edit" && !editableFields.has("targetAudienceDescription")}
              multiline
              minRows={3}
            />
            {canManageAccounts ? (
              <TextField
                label="Тип акаунту для призначення"
                value={formData.assignedAccountScope}
                onChange={(event) =>
                  setFormData((prev) => {
                    const nextScope = event.target.value as "owner" | "technical";
                    const nextAssignableOptions = getAssignableAccountOptions({
                      accountOptions,
                      platform: prev.platform,
                      ownerEmail: selectedOwnerValue,
                      assignedScope: nextScope,
                      canManageAccounts,
                    });
                    return {
                      ...prev,
                      assignedAccountScope: nextScope,
                      assignedAccountId: normalizeAssignedAccountId({
                        accountId: prev.assignedAccountId,
                        options: nextAssignableOptions,
                      }),
                    };
                  })
                }
                disabled={mode === "edit" && !editableFields.has("assignedAccountScope")}
                select
              >
                <MenuItem value="owner">Акаунт замовника</MenuItem>
                <MenuItem value="technical">Технічний</MenuItem>
              </TextField>
            ) : null}
            <TextField
              label="Призначити акаунт"
              value={formData.assignedAccountId}
              onChange={(event) => setFormData((prev) => ({ ...prev, assignedAccountId: event.target.value }))}
              disabled={mode === "edit" && !editableFields.has("assignedAccountId")}
              helperText={assignableAccountOptions.length === 0 ? "Немає доступних акаунтів для цього режиму та платформи." : undefined}
              select
            >
              <MenuItem value="">Не призначено</MenuItem>
              {assignableAccountOptions.map((accountOption) => (
                <MenuItem key={accountOption.id} value={accountOption.id}>
                  {accountOption.label}
                </MenuItem>
              ))}
            </TextField>
          </>
        ) : null}
        <Stack spacing={1}>
          <Typography variant="subtitle2">Банер</Typography>
          <Box
            sx={{
              border: "1px dashed",
              borderColor: "divider",
              borderRadius: 1.5,
              p: 1,
              minHeight: 180,
              display: "grid",
              placeItems: "center",
              bgcolor: "background.paper",
            }}
          >
            {formData.bannerUrl ? (
              <Box
                component="img"
                src={formData.bannerUrl}
                alt="Прев'ю банера"
                sx={{ maxWidth: "100%", maxHeight: 320, objectFit: "contain" }}
              />
            ) : (
              <Typography variant="body2" color="text.secondary">
                Банер ще не завантажено.
              </Typography>
            )}
          </Box>
          <Stack direction="row" spacing={1}>
            <Button component="label" variant="outlined" disabled={!canEditBanner}>
              Завантажити банер
              <input hidden type="file" accept="image/*,.gif" onChange={handleBannerUpload} />
            </Button>
            {formData.bannerUrl ? (
              <Button type="button" variant="outlined" onClick={() => downloadBanner(formData.bannerUrl, formData.campaignName)}>
                Скачати банер
              </Button>
            ) : null}
            {formData.bannerUrl ? (
              <Button
                variant="text"
                disabled={!canEditBanner}
                onClick={() => setFormData((prev) => ({ ...prev, bannerUrl: "" }))}
              >
                Прибрати
              </Button>
            ) : null}
          </Stack>
        </Stack>
        <TextField
          label="Власник (клієнт)"
          value={selectedOwnerValue}
          onChange={(event) =>
            setFormData((prev) => {
              const nextOwner = event.target.value;
              const nextAssignableOptions = getAssignableAccountOptions({
                accountOptions,
                platform: prev.platform,
                ownerEmail: nextOwner,
                assignedScope: prev.assignedAccountScope,
                canManageAccounts,
              });
              return {
                ...prev,
                owner: nextOwner,
                assignedAccountId: normalizeAssignedAccountId({
                  accountId: prev.assignedAccountId,
                  options: nextAssignableOptions,
                }),
              };
            })
          }
          disabled={userRole === "client" || (mode === "edit" && !editableFields.has("owner"))}
          helperText={userRole !== "client" && ownerOptions.length === 0 ? "Немає активних клієнтів для вибору." : undefined}
          select
          required
        >
          {ownerSelectOptions.map((option) => (
            <MenuItem key={option.email} value={option.email}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Статус"
          value={formData.status}
          onChange={(event) => setFormData((prev) => ({ ...prev, status: event.target.value }))}
          disabled={mode === "create" || (mode === "edit" && !editableFields.has("status"))}
          select
        >
          <MenuItem value="Draft">Draft</MenuItem>
          <MenuItem value="Review">Review</MenuItem>
          <MenuItem value="Published">Published</MenuItem>
        </TextField>
        {mode === "create" && userRole === "client" ? (
          <TextField
            label="Опис заявки"
            value={formData.description}
            onChange={(event) => setFormData((prev) => ({ ...prev, description: event.target.value }))}
            required
            multiline
            minRows={3}
          />
        ) : null}

        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" disabled={isSaving || (userRole !== "client" && ownerOptions.length === 0)}>
            {isSaving ? "Збереження..." : mode === "create" ? (userRole === "client" ? "Створити заявку" : "Створити") : "Зберегти"}
          </Button>
          <Button type="button" onClick={() => router.push("/ads/social-banners")}>
            Скасувати
          </Button>
        </Stack>
      </Stack>
    </Paper>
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

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Не вдалося прочитати файл."));
    reader.readAsDataURL(file);
  });
}

async function readError(response: Response, fallback: string) {
  try {
    const payload = (await response.json()) as { message?: string };
    return payload.message || fallback;
  } catch {
    return fallback;
  }
}

function mergeOwnerOptions(ownerOptions: OwnerOption[], selectedOwnerValue: string) {
  if (!selectedOwnerValue) {
    return ownerOptions;
  }
  if (ownerOptions.some((option) => option.email === selectedOwnerValue)) {
    return ownerOptions;
  }
  return [...ownerOptions, { email: selectedOwnerValue, label: selectedOwnerValue }];
}

function normalizePlacementTargetsByPlatform(
  placementTargets: SocialBannerPlacementOption[] | undefined,
  platform: SocialBannerPlatform | ""
) {
  const availablePlacementOptions = getPlacementOptionsByPlatform(platform);
  const nextTargets = placementTargets || [];
  return Array.from(new Set(nextTargets.filter((target) => availablePlacementOptions.includes(target))));
}

function toPlacementTargetsValue(value: unknown): SocialBannerPlacementOption[] {
  if (Array.isArray(value)) {
    return value.filter(
      (target): target is SocialBannerPlacementOption =>
        typeof target === "string" && SOCIAL_BANNER_PLACEMENT_OPTIONS.includes(target as SocialBannerPlacementOption)
    );
  }
  if (typeof value === "string" && value.length > 0) {
    return value
      .split(",")
      .map((target) => target.trim())
      .filter((target): target is SocialBannerPlacementOption =>
        SOCIAL_BANNER_PLACEMENT_OPTIONS.includes(target as SocialBannerPlacementOption)
      );
  }
  return [];
}

function getAssignableAccountOptions({
  accountOptions,
  platform,
  ownerEmail,
  assignedScope,
  canManageAccounts,
}: {
  accountOptions: AdAccountOptionDto[];
  platform: SocialBannerPlatform | "";
  ownerEmail: string;
  assignedScope: "owner" | "technical";
  canManageAccounts: boolean;
}) {
  const provider = getAccountProviderByPlatform(platform);
  if (!provider) {
    return [];
  }

  return accountOptions.filter((option) => {
    if (option.provider !== provider) {
      return false;
    }
    if (canManageAccounts) {
      if (assignedScope === "technical") {
        return option.isTechnical;
      }
      return option.ownerEmail.toLowerCase() === ownerEmail.toLowerCase();
    }
    return !option.isTechnical && option.ownerEmail.toLowerCase() === ownerEmail.toLowerCase();
  });
}

function getAccountProviderByPlatform(platform: SocialBannerPlatform | "") {
  if (platform === "facebook") {
    return "facebook";
  }
  if (platform === "google_ads") {
    return "google_ads";
  }
  return null;
}

function normalizeAssignedAccountId({ accountId, options }: { accountId: string; options: AdAccountOptionDto[] }) {
  if (!accountId) {
    return "";
  }
  return options.some((option) => option.id === accountId) ? accountId : "";
}
