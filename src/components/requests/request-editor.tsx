"use client";

import { useState } from "react";
import Alert from "@mui/material/Alert";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import MenuItem from "@mui/material/MenuItem";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { canManageAllAdAccounts, type AdAccountOptionDto } from "@/lib/ad-accounts";
import type { AdType } from "@/lib/ads-permissions";
import { REQUEST_AD_TYPE_LABELS, REQUEST_STATUSES, REQUEST_STATUS_LABELS, canAssignRequest, type RequestStatus } from "@/lib/ad-requests";
import type { UserRole } from "@/lib/constants/roles";
import RoleIcon from "@/components/shared/role-icon";
import { ROLE_LABELS } from "@/lib/constants/roles";
import {
  SOCIAL_BANNER_PLACEMENT_LABELS,
  SOCIAL_BANNER_PLACEMENT_OPTIONS,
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

type RequestMessage = {
  id: string;
  authorName: string;
  authorRole: UserRole;
  text: string;
  createdAt: string;
};

type RequestData = {
  id: string;
  adType: AdType;
  ownerUserId: string;
  ownerEmail: string;
  description: string;
  status: RequestStatus;
  assigneeUserId: string | null;
  assigneeEmail: string;
  payload: Record<string, unknown>;
  createdAdId: string;
};

type Props = {
  request: RequestData;
  messages: RequestMessage[];
  currentUser: {
    id: string;
    role: UserRole;
  };
  assigneeOptions: Array<{
    id: string;
    name: string;
    email: string;
    role: "developer" | "designer" | "manager";
  }>;
  accountOptions: AdAccountOptionDto[];
};

type RequestFormState = {
  description: string;
  status: RequestStatus;
  assigneeEmail: string;
  projectName: string;
  domain: string;
  adLink: string;
  budget: number;
  campaignName: string;
  city: string;
  screenCode: string;
  bannerMode: SocialBannerMode;
  platform: SocialBannerPlatform | "";
  placementTargets: SocialBannerPlacementOption[];
  targetAudienceDescription: string;
  assignedAccountScope: "owner" | "technical";
  assignedAccountId: string;
  bannerUrl: string;
};

type LandingImageMode = "svg" | "generated_images";

export default function RequestEditor({ request, messages, currentUser, assigneeOptions, accountOptions }: Props) {
  const [requestState, setRequestState] = useState<RequestData>(request);
  const [formData, setFormData] = useState<RequestFormState>(() => toFormState(request));
  const [chatMessages, setChatMessages] = useState<RequestMessage[]>(messages);
  const [messageText, setMessageText] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [aiBrief, setAiBrief] = useState(() => String(request.payload.aiBrief || ""));
  const [aiRevisionPrompt, setAiRevisionPrompt] = useState("");
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  const isOwnerClient = currentUser.role === "client" && requestState.ownerUserId === currentUser.id;
  const isAssignee = requestState.assigneeUserId === currentUser.id;
  const canAssign = canAssignRequest(currentUser.role);
  const canManageAccounts = canManageAllAdAccounts(currentUser.role);
  const canEdit = canAssign || ((currentUser.role === "developer" || currentUser.role === "designer") && isAssignee);
  const canComment = isOwnerClient || canEdit;
  const canUploadBanner = canEdit && currentUser.role !== "client";
  const canUseAi = isOwnerClient || canEdit;
  const aiIsGenerated = requestState.payload.aiIsGenerated === true;
  const aiRevisionUsed = requestState.payload.aiRevisionUsed === true;
  const hasTrackingToken = typeof requestState.payload.trackingToken === "string" && requestState.payload.trackingToken.length > 0;
  const assignableAccountOptions = getAssignableAccountOptions({
    accountOptions,
    platform: formData.platform,
    ownerEmail: requestState.ownerEmail,
    assignedScope: formData.assignedAccountScope,
    canManageAccounts,
  });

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
      setError("Не вдалося завантажити банер.");
    }
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit) {
      return;
    }

    setError("");
    setSuccessMessage("");
    setIsSaving(true);

    if (requestState.adType === "social-banners" && formData.bannerMode === "turnkey" && !formData.platform) {
      setError("Для режиму \"Під ключ\" оберіть платформу.");
      setIsSaving(false);
      return;
    }

    if (
      requestState.adType === "social-banners" &&
      formData.bannerMode === "turnkey" &&
      normalizePlacementTargetsByPlatform(formData.placementTargets, formData.platform).length === 0
    ) {
      setError("Оберіть хоча б один пункт у полі \"Розмістити на\".");
      setIsSaving(false);
      return;
    }
    const normalizedAdLink = formData.adLink.trim() || undefined;

    const response = await fetch("/api/ad-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: requestState.id,
        changes: {
          description: formData.description,
          status: formData.status,
          assigneeEmail: formData.assigneeEmail,
          projectName: formData.projectName,
          domain: formData.domain,
          adLink: requestState.adType === "social-banners"
            ? formData.bannerMode === "turnkey"
              ? normalizedAdLink
              : undefined
            : normalizedAdLink,
          budget: formData.budget,
          campaignName: formData.campaignName,
          city: formData.city,
          screenCode: formData.screenCode,
          bannerMode: formData.bannerMode,
          platform: formData.bannerMode === "turnkey" ? formData.platform : undefined,
          placementTargets:
            formData.bannerMode === "turnkey"
              ? normalizePlacementTargetsByPlatform(formData.placementTargets, formData.platform)
              : undefined,
          targetAudienceDescription:
            formData.bannerMode === "turnkey" && formData.targetAudienceDescription.trim()
              ? formData.targetAudienceDescription.trim()
              : undefined,
          assignedAccountScope:
            formData.bannerMode === "turnkey" && formData.assignedAccountId
              ? (currentUser.role === "client" ? "owner" : formData.assignedAccountScope)
              : undefined,
          assignedAccountId: formData.bannerMode === "turnkey" && formData.assignedAccountId ? formData.assignedAccountId : undefined,
          bannerUrl: formData.bannerUrl,
        },
      }),
    });

    if (!response.ok) {
      setError(await readError(response, "Не вдалося зберегти заявку."));
      setIsSaving(false);
      return;
    }

    const payload = (await response.json()) as { request: RequestData };
    setRequestState(payload.request);
    setFormData(toFormState(payload.request));
    setSuccessMessage("Зміни збережено.");
    setIsSaving(false);
  }

  async function handleSendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canComment || !messageText.trim()) {
      return;
    }

    setError("");
    setIsSendingMessage(true);
    const response = await fetch("/api/ad-requests/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId: requestState.id,
        text: messageText.trim(),
      }),
    });
    if (!response.ok) {
      setError(await readError(response, "Не вдалося надіслати повідомлення."));
      setIsSendingMessage(false);
      return;
    }

    const payload = (await response.json()) as { message: RequestMessage };
    setChatMessages((prev) => [...prev, payload.message]);
    setMessageText("");
    setIsSendingMessage(false);
  }

  async function handleGenerateAi({
    useRevision,
    landingImageMode,
  }: {
    useRevision: boolean;
    landingImageMode?: LandingImageMode;
  }) {
    if (!canUseAi) {
      return;
    }
    setError("");
    setSuccessMessage("");

    if (aiBrief.trim().length < 10) {
      setError("Введіть детальний бриф (мінімум 10 символів).");
      return;
    }
    if (useRevision && aiRevisionPrompt.trim().length < 5) {
      setError("Введіть правку (мінімум 5 символів).");
      return;
    }

    setIsGeneratingAi(true);
    const resolvedLandingImageMode: LandingImageMode | undefined =
      requestState.adType === "landing-sites"
        ? landingImageMode || (requestState.payload.aiLandingImageMode === "generated_images" ? "generated_images" : "svg")
        : undefined;
    const response = await fetch("/api/ad-requests/ai-generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId: requestState.id,
        brief: aiBrief.trim(),
        revisionPrompt: useRevision ? aiRevisionPrompt.trim() : undefined,
        landingImageMode: resolvedLandingImageMode,
      }),
    });

    if (!response.ok) {
      setError(await readError(response, "Не вдалося згенерувати файл."));
      setIsGeneratingAi(false);
      return;
    }

    const payload = (await response.json()) as { request: { payload: Record<string, unknown> } };
    const nextRequest = { ...requestState, payload: payload.request.payload };
    setRequestState(nextRequest);
    setFormData(toFormState(nextRequest));
    setAiBrief(String(payload.request.payload.aiBrief || aiBrief));
    setAiRevisionPrompt("");
    setSuccessMessage(
      useRevision
        ? "Правку застосовано, файл оновлено."
        : requestState.adType === "landing-sites"
        ? resolvedLandingImageMode === "generated_images"
          ? "AI лендінг згенеровано з AI-зображеннями та додано до заявки."
          : "AI лендінг згенеровано у стандартному SVG-режимі та додано до заявки."
        : "AI файл згенеровано та додано до заявки."
    );
    setIsGeneratingAi(false);
  }

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", xl: "minmax(0, 1fr) 360px" },
        gap: 2,
        alignItems: "start",
      }}
    >
      <Paper sx={{ p: 3 }}>
        <Stack spacing={2.5} component="form" onSubmit={handleSave}>
          <Box>
            <Typography variant="h6">{REQUEST_AD_TYPE_LABELS[requestState.adType]}</Typography>
            <Typography variant="body2" color="text.secondary">
              Замовник: {requestState.ownerEmail}
            </Typography>
          </Box>

          {error ? <Alert severity="error">{error}</Alert> : null}
          {successMessage ? <Alert severity="success">{successMessage}</Alert> : null}

          <TextField
            label="Опис заявки"
            value={formData.description}
            onChange={(event) => setFormData((prev) => ({ ...prev, description: event.target.value }))}
            disabled={!canEdit}
            multiline
            minRows={3}
            required
          />

          {requestState.adType === "landing-sites" ? (
            <>
              <TextField
                label="Проєкт"
                value={formData.projectName}
                onChange={(event) => setFormData((prev) => ({ ...prev, projectName: event.target.value }))}
                disabled={!canEdit}
                required
              />
              <TextField
                label="Домен"
                value={formData.domain}
                onChange={(event) => setFormData((prev) => ({ ...prev, domain: event.target.value }))}
                disabled={!canEdit}
                required
              />
              <TextField
                label="Рекламне посилання"
                value={formData.adLink}
                onChange={(event) => setFormData((prev) => ({ ...prev, adLink: event.target.value }))}
                disabled={!canEdit}
              />
              {hasTrackingToken ? (
                <TextField
                  label="Трекінгове посилання"
                  value={buildTrackingPath(String(requestState.payload.trackingToken))}
                  slotProps={{ input: { readOnly: true } }}
                />
              ) : null}
              <TextField
                label="Бюджет"
                type="number"
                value={formData.budget}
                onChange={(event) => setFormData((prev) => ({ ...prev, budget: Number(event.target.value) }))}
                disabled={!canEdit}
                required
              />
              <Stack spacing={1}>
                <Typography variant="subtitle2">Архів лендінга</Typography>
                {String(requestState.payload.codeArchiveData || "") ? (
                  <Button
                    component="a"
                    href={String(requestState.payload.codeArchiveData)}
                    download={String(requestState.payload.codeArchiveName || "landing-code-archive.zip")}
                    size="small"
                    variant="outlined"
                  >
                    Скачати архів
                  </Button>
                ) : (
                  <Typography color="text.secondary">Архів ще не додано.</Typography>
                )}
              </Stack>
            </>
          ) : null}

          {requestState.adType === "outdoor-screens" ? (
            <>
              <TextField
                label="Кампанія"
                value={formData.campaignName}
                onChange={(event) => setFormData((prev) => ({ ...prev, campaignName: event.target.value }))}
                disabled={!canEdit}
                required
              />
              <TextField
                label="Місто"
                value={formData.city}
                onChange={(event) => setFormData((prev) => ({ ...prev, city: event.target.value }))}
                disabled={!canEdit}
                required
              />
              <TextField
                label="Код екрана"
                value={formData.screenCode}
                onChange={(event) => setFormData((prev) => ({ ...prev, screenCode: event.target.value }))}
                disabled={!canEdit}
                required
              />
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
                      alt={formData.campaignName || "Банер"}
                      sx={{ maxWidth: "100%", maxHeight: 320, objectFit: "contain" }}
                    />
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Банер ще не завантажено.
                    </Typography>
                  )}
                </Box>
                {canUploadBanner ? (
                  <Stack direction="row" spacing={1}>
                    <Button component="label" variant="outlined">
                      Завантажити банер
                      <input hidden type="file" accept="image/*,.gif" onChange={handleBannerUpload} />
                    </Button>
                    {formData.bannerUrl ? (
                      <Button variant="text" onClick={() => setFormData((prev) => ({ ...prev, bannerUrl: "" }))}>
                        Прибрати
                      </Button>
                    ) : null}
                  </Stack>
                ) : null}
              </Stack>
            </>
          ) : null}

          {requestState.adType === "social-banners" ? (
            <>
              <TextField
                label="Кампанія"
                value={formData.campaignName}
                onChange={(event) => setFormData((prev) => ({ ...prev, campaignName: event.target.value }))}
                disabled={!canEdit}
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
                      targetAudienceDescription: value === "turnkey" ? prev.targetAudienceDescription : "",
                      assignedAccountScope: value === "turnkey" ? prev.assignedAccountScope : "owner",
                      assignedAccountId:
                        value === "turnkey"
                          ? normalizeAssignedAccountId({
                              accountId: prev.assignedAccountId,
                              options: getAssignableAccountOptions({
                                accountOptions,
                                platform: prev.platform || "facebook",
                                ownerEmail: requestState.ownerEmail,
                                assignedScope: prev.assignedAccountScope,
                                canManageAccounts,
                              }),
                            })
                          : "",
                    }));
                  }}
                  disabled={!canEdit}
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
                          ownerEmail: requestState.ownerEmail,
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
                    disabled={!canEdit}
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
                    disabled={!canEdit}
                    required
                    slotProps={{
                      select: {
                        multiple: true,
                        renderValue: (selected: unknown) =>
                          toPlacementTargetsValue(selected)
                            .map((option) => SOCIAL_BANNER_PLACEMENT_LABELS[option])
                            .join(", "),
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
                    disabled={!canEdit}
                  />
                  {hasTrackingToken ? (
                    <TextField
                      label="Трекінгове посилання"
                      value={buildTrackingPath(String(requestState.payload.trackingToken))}
                      slotProps={{ input: { readOnly: true } }}
                    />
                  ) : null}
                  <TextField
                    label="Опис таргет аудиторіїї"
                    value={formData.targetAudienceDescription}
                    onChange={(event) => setFormData((prev) => ({ ...prev, targetAudienceDescription: event.target.value }))}
                    disabled={!canEdit}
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
                            ownerEmail: requestState.ownerEmail,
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
                      disabled={!canEdit}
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
                    disabled={!canEdit}
                    helperText={assignableAccountOptions.length === 0 ? "Немає доступних акаунтів для цієї платформи." : undefined}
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
                      alt={formData.campaignName || "Банер"}
                      sx={{ maxWidth: "100%", maxHeight: 320, objectFit: "contain" }}
                    />
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Банер ще не завантажено.
                    </Typography>
                  )}
                </Box>
                {canUploadBanner ? (
                  <Stack direction="row" spacing={1}>
                    <Button component="label" variant="outlined">
                      Завантажити банер
                      <input hidden type="file" accept="image/*,.gif" onChange={handleBannerUpload} />
                    </Button>
                    {formData.bannerUrl ? (
                      <Button variant="text" onClick={() => setFormData((prev) => ({ ...prev, bannerUrl: "" }))}>
                        Прибрати
                      </Button>
                    ) : null}
                  </Stack>
                ) : null}
              </Stack>
            </>
          ) : null}

          <Divider />
          <Stack spacing={1.25}>
            <Typography variant="subtitle1">AI генерація</Typography>
            <TextField
              label={requestState.adType === "landing-sites" ? "Бриф для лендінга" : "Бриф для банера"}
              value={aiBrief}
              onChange={(event) => setAiBrief(event.target.value)}
              disabled={!canUseAi || isGeneratingAi}
              multiline
              minRows={3}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              {requestState.adType === "landing-sites" ? (
                <>
                  <Button
                    type="button"
                    variant="outlined"
                    disabled={!canUseAi || aiIsGenerated || isGeneratingAi}
                    onClick={() => void handleGenerateAi({ useRevision: false, landingImageMode: "svg" })}
                  >
                    {isGeneratingAi ? "Генерація..." : "Згенерувати (SVG режим)"}
                  </Button>
                  <Button
                    type="button"
                    variant="outlined"
                    disabled={!canUseAi || aiIsGenerated || isGeneratingAi}
                    onClick={() => void handleGenerateAi({ useRevision: false, landingImageMode: "generated_images" })}
                  >
                    {isGeneratingAi ? "Генерація..." : "Згенерувати з AI-зображеннями"}
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="outlined"
                  disabled={!canUseAi || aiIsGenerated || isGeneratingAi}
                  onClick={() => void handleGenerateAi({ useRevision: false })}
                >
                  {isGeneratingAi ? "Генерація..." : "Згенерувати файл"}
                </Button>
              )}
              <TextField
                label="Правка до генерації (доступна 1 раз)"
                value={aiRevisionPrompt}
                onChange={(event) => setAiRevisionPrompt(event.target.value)}
                disabled={!canUseAi || !aiIsGenerated || aiRevisionUsed || isGeneratingAi}
                sx={{ flex: 1 }}
              />
              <Button
                type="button"
                variant="outlined"
                disabled={!canUseAi || !aiIsGenerated || aiRevisionUsed || isGeneratingAi}
                onClick={() => void handleGenerateAi({ useRevision: true })}
              >
                Застосувати правку
              </Button>
            </Stack>
            {requestState.adType === "landing-sites" ? (
              <Typography variant="caption" color="text.secondary">
                Поточний режим лендінга:{" "}
                {requestState.payload.aiLandingImageMode === "generated_images" ? "AI-зображення" : "SVG (за замовчуванням)"}.
              </Typography>
            ) : null}
            <Typography variant="caption" color="text.secondary">
              {aiIsGenerated
                ? aiRevisionUsed
                  ? "AI файл згенеровано. Правка вже використана."
                  : "AI файл згенеровано. Доступна одна правка."
                : "Після генерації файл автоматично підставляється в заявку."}
            </Typography>
          </Stack>

          <TextField
            label="Статус"
            value={formData.status}
            onChange={(event) => setFormData((prev) => ({ ...prev, status: event.target.value as RequestStatus }))}
            select
            disabled={!canEdit}
          >
            {REQUEST_STATUSES.map((status) => (
              <MenuItem key={status} value={status}>
                {REQUEST_STATUS_LABELS[status]}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="Відповідальний"
            value={formData.assigneeEmail}
            onChange={(event) => setFormData((prev) => ({ ...prev, assigneeEmail: event.target.value }))}
            disabled={!canAssign}
            helperText={canAssign ? "Список: розробники, дизайнери, менеджери." : "Недостатньо прав для призначення."}
            select
          >
            <MenuItem value="">Не призначено</MenuItem>
            {assigneeOptions.map((assignee) => (
              <MenuItem key={assignee.id} value={assignee.email}>
                {`${assignee.name} · ${ROLE_LABELS[assignee.role]} · ${assignee.email}`}
              </MenuItem>
            ))}
          </TextField>

          <Divider />
          <Typography variant="body2" color={requestState.createdAdId ? "success.main" : "text.secondary"}>
            {requestState.createdAdId
              ? `Сутність реклами створена (ID: ${requestState.createdAdId}).`
              : "Сутність реклами буде створена автоматично при статусі \"Готово\"."}
          </Typography>

          {canEdit ? (
            <Button type="submit" variant="contained" disabled={isSaving}>
              {isSaving ? "Збереження..." : "Зберегти заявку"}
            </Button>
          ) : null}
        </Stack>
      </Paper>

      <Paper sx={{ p: 2.5 }}>
        <Stack spacing={1.5}>
          <Typography variant="h6">Чат заявки</Typography>
          <Typography variant="body2" color="text.secondary">
            Доступ: замовник, відповідальний, менеджер, адмін.
          </Typography>
          <Divider />
          <Stack spacing={1.25} sx={{ maxHeight: 520, overflowY: "auto", pr: 0.5 }}>
            {chatMessages.map((message) => (
              <Stack key={message.id} direction="row" spacing={1.25} sx={{ alignItems: "flex-start" }}>
                <Avatar sx={{ bgcolor: "action.selected", color: "text.primary", width: 34, height: 34 }}>
                  <RoleIcon role={message.authorRole} fontSize="small" />
                </Avatar>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {message.authorName} ({ROLE_LABELS[message.authorRole]})
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(message.createdAt).toLocaleString("uk-UA")}
                  </Typography>
                  <Typography variant="body2">{message.text}</Typography>
                </Box>
              </Stack>
            ))}
            {chatMessages.length === 0 ? <Typography color="text.secondary">Поки немає повідомлень.</Typography> : null}
          </Stack>
          {canComment ? (
            <Box component="form" onSubmit={handleSendMessage}>
              <Stack spacing={1}>
                <TextField
                  label="Повідомлення"
                  value={messageText}
                  onChange={(event) => setMessageText(event.target.value)}
                  multiline
                  minRows={2}
                  required
                />
                <Button type="submit" variant="outlined" disabled={isSendingMessage}>
                  {isSendingMessage ? "Надсилання..." : "Надіслати"}
                </Button>
              </Stack>
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Ви можете переглядати чат, але не маєте прав писати в нього.
            </Typography>
          )}
        </Stack>
      </Paper>
    </Box>
  );
}

function toFormState(request: RequestData): RequestFormState {
  const bannerMode = normalizeSocialBannerMode(request.payload.bannerMode, request.payload.platform);
  const platform = bannerMode === "turnkey" ? normalizeSocialBannerPlatform(request.payload.platform) : "";
  const placementTargets =
    bannerMode === "turnkey" ? normalizePlacementTargets(request.payload.placementTargets) : [];

  return {
    description: request.description || "",
    status: request.status,
    assigneeEmail: request.assigneeEmail || "",
    projectName: String(request.payload.projectName || ""),
    domain: String(request.payload.domain || ""),
    adLink: request.adType === "social-banners"
      ? bannerMode === "turnkey"
        ? String(request.payload.adLink || "")
        : ""
      : String(request.payload.adLink || ""),
    budget: Number(request.payload.budget || 0),
    campaignName: String(request.payload.campaignName || ""),
    city: String(request.payload.city || ""),
    screenCode: String(request.payload.screenCode || ""),
    bannerMode,
    platform,
    placementTargets,
    targetAudienceDescription: bannerMode === "turnkey" ? String(request.payload.targetAudienceDescription || "") : "",
    assignedAccountScope: request.payload.assignedAccountScope === "technical" ? "technical" : "owner",
    assignedAccountId: bannerMode === "turnkey" ? String(request.payload.assignedAccountId || "") : "",
    bannerUrl: String(request.payload.bannerUrl || ""),
  };
}

async function readError(response: Response, fallback: string) {
  try {
    const payload = (await response.json()) as { message?: string };
    return payload.message || fallback;
  } catch {
    return fallback;
  }
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Не вдалося прочитати файл."));
    reader.readAsDataURL(file);
  });
}

function normalizeSocialBannerPlatform(value: unknown): SocialBannerPlatform {
  if (typeof value === "string" && SOCIAL_BANNER_PLATFORMS.includes(value as SocialBannerPlatform)) {
    return value as SocialBannerPlatform;
  }
  return "facebook";
}

function normalizeSocialBannerMode(value: unknown, platformValue: unknown): SocialBannerMode {
  if (typeof value === "string" && SOCIAL_BANNER_MODES.includes(value as SocialBannerMode)) {
    return value as SocialBannerMode;
  }
  if (typeof platformValue === "string" && platformValue.length > 0) {
    return "turnkey";
  }
  return "self_host";
}

function normalizePlacementTargets(value: unknown): SocialBannerPlacementOption[] {
  if (Array.isArray(value)) {
    return value.filter(
      (option): option is SocialBannerPlacementOption =>
        typeof option === "string" && SOCIAL_BANNER_PLACEMENT_OPTIONS.includes(option as SocialBannerPlacementOption)
    );
  }
  return [];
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
