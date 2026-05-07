"use client";

import type { SvgIconProps } from "@mui/material/SvgIcon";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import BrushOutlinedIcon from "@mui/icons-material/BrushOutlined";
import CodeOutlinedIcon from "@mui/icons-material/CodeOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import SupervisorAccountOutlinedIcon from "@mui/icons-material/SupervisorAccountOutlined";
import type { UserRole } from "@/lib/constants/roles";

type Props = SvgIconProps & {
  role: UserRole;
};

export default function RoleIcon({ role, ...iconProps }: Props) {
  if (role === "admin") {
    return <AdminPanelSettingsOutlinedIcon {...iconProps} />;
  }
  if (role === "manager") {
    return <SupervisorAccountOutlinedIcon {...iconProps} />;
  }
  if (role === "developer") {
    return <CodeOutlinedIcon {...iconProps} />;
  }
  if (role === "designer") {
    return <BrushOutlinedIcon {...iconProps} />;
  }
  return <PersonOutlineOutlinedIcon {...iconProps} />;
}

