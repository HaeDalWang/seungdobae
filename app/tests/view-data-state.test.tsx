import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import Overview from "../src/views/Overview";
import Certifications from "../src/views/Certifications";
import { useProfile, useCredly, useCertifications, useProjects } from "../src/data/hooks";
import { EMPTY_PROFILE, type CredlyBadge } from "../src/data/types";
import { ko } from "../src/i18n/ko";

vi.mock("../src/data/hooks", () => ({
  useProfile: vi.fn(), useCredly: vi.fn(), useCertifications: vi.fn(), useProjects: vi.fn(),
}));

afterEach(cleanup);
const renderMarkup = (view: JSX.Element) => {
  cleanup();
  return render(view).container.innerHTML;
};

const badge: CredlyBadge = {
  id: "manual", name: "Manual certificate", issuer: "Issuer", skills: [],
  imageUrl: "", url: "", issuedAt: "2023-08-15", expiresAt: "",
};
const profile = {
  ...EMPTY_PROFILE, name: "Name", careerStartDate: "2022-01-01",
  metrics: { tickets: 123, clusters: 4 },
};

beforeEach(() => {
  vi.mocked(useProfile).mockReturnValue({ data: profile, loading: false, error: null });
  vi.mocked(useCredly).mockReturnValue({ data: { badges: [], fetchedAt: "" }, loading: false, error: null });
  vi.mocked(useCertifications).mockReturnValue({ data: [badge], loading: false, error: null });
  vi.mocked(useProjects).mockReturnValue({ data: [], loading: false, error: null });
});

test("profile 실패 시 fallback 0을 실제 KPI로 표시하지 않는다", () => {
  vi.mocked(useProfile).mockReturnValue({ data: EMPTY_PROFILE, loading: false, error: "invalid" });
  const html = renderMarkup(<Overview />);
  expect(html).toContain(ko.common.error);
  expect(html).not.toContain(ko.overview.ticketCount);
  expect(html).not.toContain(ko.overview.clusterCount);
  expect(html).toContain(badge.name);
});

test.each([true, false])("수동 자격증 loading=%s 시 합계를 숨기고 소스 상태를 표시한다", (loading) => {
  vi.mocked(useCertifications).mockReturnValue({ data: [], loading, error: loading ? null : "invalid" });
  vi.mocked(useCredly).mockReturnValue({
    data: { badges: [{ ...badge, name: "Credly certificate" }], fetchedAt: "" }, loading: false, error: null,
  });
  const html = renderMarkup(<Overview />);
  expect(html).toContain(loading ? ko.common.loading : ko.common.error);
  expect(html).toContain("Credly certificate");
  expect(html.split(ko.overview.certCount)).toHaveLength(2); // 목록 제목만 남는다
});

test.each(["credly", "manual"])("%s 실패 시 다른 자격증 소스를 유지한다", (source) => {
  if (source === "credly") {
    vi.mocked(useCredly).mockReturnValue({ data: { badges: [], fetchedAt: "" }, loading: false, error: "invalid" });
  } else {
    vi.mocked(useCertifications).mockReturnValue({ data: [], loading: false, error: "invalid" });
    vi.mocked(useCredly).mockReturnValue({ data: { badges: [badge], fetchedAt: "" }, loading: false, error: null });
  }
  const html = renderMarkup(<Certifications />);
  expect(html).toContain(ko.common.error);
  expect(html).toContain(badge.name);
  expect(html).not.toContain(ko.common.empty);
});

test("measuredAt은 있을 때만 KPI와 IaC 설명에 표시한다", () => {
  vi.mocked(useProfile).mockReturnValue({
    data: { ...profile, metrics: { ...profile.metrics, measuredAt: "2026-11-30",
      iac: { terraformLines: 10, resources: 5, modules: 1, helmReleases: 2 } } },
    loading: false, error: null,
  });
  expect(renderMarkup(<Overview />).split("2026.11.30 기준")).toHaveLength(3);
  vi.mocked(useProfile).mockReturnValue({ data: profile, loading: false, error: null });
  expect(renderMarkup(<Overview />)).not.toContain("2026.11.30 기준");
});
