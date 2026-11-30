import { expect, test } from "vitest";
// @ts-expect-error .mjs 스크립트는 타입 선언이 없다
import { buildRecentRepos } from "../scripts/fetch-github.mjs";

test("recentRepos는 허용된 원본 공개 저장소만 최신순으로 최대 6개 보여준다", () => {
  const names = ["eks-upgrade-skills", "kcal", "keycloak-study-playground", "tiket-public", "seungdo-plugins", "seungdobae", "KubeScout"];
  const repos = names.map((name, i) => ({
    name, updated_at: `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
    html_url: `https://github.com/example/${name}`,
  }));
  const result = buildRecentRepos([
    ...repos,
    { name: "unlisted", updated_at: "2026-11-30T00:00:00Z" },
    { ...repos[0], archived: true, updated_at: "2026-11-30T00:00:00Z" },
    { ...repos[0], private: true, updated_at: "2026-11-30T00:00:00Z" },
    { ...repos[0], fork: true, updated_at: "2026-11-30T00:00:00Z" },
  ]);
  expect(result.map((repo: { name: string }) => repo.name)).toEqual(names.slice(1).reverse());
});
