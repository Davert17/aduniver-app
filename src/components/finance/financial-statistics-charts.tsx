"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { BarChart, LineChart, PieChart } from "@mui/x-charts";

type Props = {
  timelineLabels: string[];
  timelineTopUps: number[];
  timelineDeductions: number[];
  spentByClientLabels: string[];
  spentByClientValues: number[];
  frequencyByClientLabels: string[];
  frequencyByClientValues: number[];
  spentByCampaignLabels: string[];
  spentByCampaignValues: number[];
};

export default function FinancialStatisticsCharts({
  timelineLabels,
  timelineTopUps,
  timelineDeductions,
  spentByClientLabels,
  spentByClientValues,
  frequencyByClientLabels,
  frequencyByClientValues,
  spentByCampaignLabels,
  spentByCampaignValues,
}: Props) {
  return (
    <Stack spacing={2}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", xl: "repeat(2, minmax(0, 1fr))" },
          gap: 2,
        }}
      >
        <Paper sx={{ p: 2, minHeight: 360 }}>
          <Typography variant="subtitle1">Поповнення vs Списання (по місяцях)</Typography>
          <LineChart
            xAxis={[{ id: "months", scaleType: "point", data: safeLabels(timelineLabels) }]}
            series={[
              { id: "topups", data: safeNumbers(timelineTopUps, timelineLabels.length), label: "Поповнення" },
              { id: "deductions", data: safeNumbers(timelineDeductions, timelineLabels.length), label: "Списання" },
            ]}
            height={300}
            margin={{ left: 60, right: 30, top: 30, bottom: 40 }}
          />
        </Paper>

        <Paper sx={{ p: 2, minHeight: 360 }}>
          <Typography variant="subtitle1">Хто скільки витрачає</Typography>
          <BarChart
            xAxis={[{ id: "clients-total", scaleType: "band", data: safeLabels(spentByClientLabels) }]}
            series={[{ id: "spent-total", data: safeNumbers(spentByClientValues, spentByClientLabels.length), label: "Витрати" }]}
            height={300}
            margin={{ left: 60, right: 20, top: 30, bottom: 60 }}
          />
        </Paper>

        <Paper sx={{ p: 2, minHeight: 360 }}>
          <Typography variant="subtitle1">Як часто витрачають (кількість списань)</Typography>
          <BarChart
            xAxis={[{ id: "clients-frequency", scaleType: "band", data: safeLabels(frequencyByClientLabels) }]}
            series={[{ id: "spent-frequency", data: safeNumbers(frequencyByClientValues, frequencyByClientLabels.length), label: "Операції" }]}
            height={300}
            margin={{ left: 60, right: 20, top: 30, bottom: 60 }}
          />
        </Paper>

        <Paper sx={{ p: 2, minHeight: 360 }}>
          <Typography variant="subtitle1">На яку рекламу витрачають (кампанії)</Typography>
          <PieChart
            series={[
              {
                data: safeCampaignData(spentByCampaignLabels, spentByCampaignValues),
              },
            ]}
            height={300}
            margin={{ top: 20, bottom: 20, left: 20, right: 20 }}
          />
        </Paper>
      </Box>
    </Stack>
  );
}

function safeLabels(labels: string[]) {
  return labels.length > 0 ? labels : ["Немає даних"];
}

function safeNumbers(values: number[], targetLength: number) {
  if (values.length > 0) {
    return values;
  }
  return new Array(Math.max(1, targetLength)).fill(0);
}

function safeCampaignData(labels: string[], values: number[]) {
  if (labels.length === 0 || values.length === 0) {
    return [{ id: "empty", value: 1, label: "Немає даних" }];
  }
  return labels.map((label, index) => ({
    id: `${label}-${index}`,
    value: Number(values[index] || 0),
    label,
  }));
}
