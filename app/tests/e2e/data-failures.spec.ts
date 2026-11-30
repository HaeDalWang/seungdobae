import { expect, test } from "@playwright/test";

const badge = {
  id: "manual", name: "Manual certificate", issuer: "Issuer", skills: [],
  imageUrl: "", url: "", issuedAt: "2023-08-15", expiresAt: "",
};

for (const source of ["credly", "certifications"]) {
  test(`${source} 실패 시 성공한 자격증 소스와 오류를 함께 표시한다`, async ({ page }) => {
    await page.route("**/data/credly.json", (route) => source === "credly"
      ? route.fulfill({ status: 503, body: "Unavailable" })
      : route.fulfill({ json: { badges: [{ ...badge, name: "Credly certificate" }] } }));
    await page.route("**/data/certifications.json", (route) => source === "certifications"
      ? route.fulfill({ status: 503, body: "Unavailable" })
      : route.fulfill({ json: [badge] }));
    await page.goto("/certifications");
    await expect(page.getByText("데이터를 불러오지 못했습니다.", { exact: true })).toBeVisible();
    await expect(page.getByText(source === "credly" ? badge.name : "Credly certificate", { exact: true })).toBeVisible();
    await page.goto("/overview");
    await expect(page.getByText("데이터를 불러오지 못했습니다.", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("보유 자격증", { exact: true })).toHaveCount(1); // KPI 합계는 숨기고 목록 제목만 유지
  });
}

test("잘못된 profile 구조는 실제 0 KPI로 표시되지 않는다", async ({ page }) => {
  await page.route("**/data/profile.json", (route) => route.fulfill({ json: {} }));
  await page.goto("/overview");
  await expect(page.getByText("데이터를 불러오지 못했습니다.", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("담당 배정 티켓 (Zendesk)", { exact: true })).toHaveCount(0);
  await expect(page.getByText("On-Call EKS 클러스터", { exact: true })).toHaveCount(0);
});

test("집계일은 KPI 설명과 IaC 설명에만 선택적으로 표시한다", async ({ page }) => {
  let measuredAt: string | undefined = "2026-11-30";
  await page.route("**/data/profile.json", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.metrics.measuredAt = measuredAt;
    await route.fulfill({ json: data });
  });
  await page.goto("/overview");
  await expect(page.getByText(/2026\.11\.30 기준/)).toHaveCount(2);
  measuredAt = undefined;
  await page.reload();
  await expect(page.getByText("담당 배정 티켓 (Zendesk)", { exact: true })).toBeVisible();
  await expect(page.getByText(/2026\.11\.30 기준/)).toHaveCount(0);
});

test("date-only 취득일은 UTC 음수 지역에서도 전날로 이동하지 않는다", async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: "America/Los_Angeles" });
  try {
    const page = await context.newPage();
    await page.route("**/data/credly.json", (route) => route.fulfill({ json: { badges: [] } }));
    await page.route("**/data/certifications.json", (route) => route.fulfill({ json: [badge] }));
    await page.goto("http://localhost:4173/certifications");
    await expect(page.getByText("2023.08.15", { exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
