import { buildPhases } from "../../../packages/code-core/src/fixtures/build-phases";

export const width = 640;
export const height = 352;
export const hitRegions = buildPhases.map(({ id }, i) => ({ id, x: 18, y: 80 + i * 86, w: width - 36, h: 72 }));
export const labels = {
  en: { title: "Build phases", legend: ["Baseline", "Candidate"], rows: buildPhases.map(r => r.label) },
  ar: { title: "مراحل البناء", legend: ["الأساس", "المرشح"], rows: ["تحليل المصدر", "حل الاستيرادات", "إصدار الوحدات"] },
};
