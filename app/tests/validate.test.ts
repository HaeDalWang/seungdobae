import { describe, test, expect } from "vitest";
import {
  parseProfile as parseRawProfile,
  parseExperience,
  parseProjects,
  parseGithub,
  parseCredly,
  parseBlog,
  parseCertifications,
} from "../src/data/validate";
const profileBase = {
  name: "배승도", title: "AWS MSP Engineer", bio: "소개", careerStartDate: "2021-01-01",
  metrics: { tickets: 0, clusters: 0 },
};
const parseProfile = (raw: Record<string, unknown>) => parseRawProfile({
  ...profileBase, ...raw,
  metrics: { ...profileBase.metrics, ...(raw.metrics as object ?? {}) },
});

describe("parseProfile", () => {
  test("정상 객체를 그대로 정규화한다", () => {
    // Arrange
    const raw = {
      name: "배승도",
      title: "AWS MSP Engineer",
      bio: "소개",
      careerStartDate: "2021-01-01",
      contact: { email: "a@b.com", github: "https://github.com/x" },
    };

    // Act
    const profile = parseProfile(raw);

    // Assert
    expect(profile.name).toBe("배승도");
    expect(profile.contact.email).toBe("a@b.com");
    expect(profile.contact.linkedin).toBeUndefined();
  });

  test("잘못된 필수 구조는 0으로 바꾸지 않고 오류를 던진다", () => {
    for (const raw of [null, "bad", [], {}, { ...profileBase, metrics: {} },
      { ...profileBase, metrics: { tickets: "1", clusters: 2 } },
      { ...profileBase, careerStartDate: "invalid" }]) {
      expect(() => parseRawProfile(raw)).toThrow();
    }
    expect(parseRawProfile(profileBase).metrics.tickets).toBe(0);
  });

  test("measuredAt은 선택 사항이며 실제 YYYY-MM-DD만 허용한다", () => {
    expect(parseProfile({}).metrics.measuredAt).toBeUndefined();
    expect(parseProfile({ metrics: { measuredAt: "2026-11-30" } }).metrics.measuredAt).toBe("2026-11-30");
    for (const measuredAt of ["2026-02-30", "2026-13-01", "2026-1-1", 123, null]) {
      expect(() => parseProfile({ metrics: { measuredAt } })).toThrow();
    }
  });
});

describe("parseExperience", () => {
  test("배열을 정규화하고 endDate 없으면 null로 둔다", () => {
    const items = parseExperience([
      { company: "회사", role: "엔지니어", startDate: "2023-03", highlights: ["a", "b"] },
    ]);
    expect(items).toHaveLength(1);
    expect(items[0].endDate).toBeNull();
    expect(items[0].highlights).toEqual(["a", "b"]);
  });

  test("배열이 아니면 오류를 던지고 빈 배열은 허용한다", () => {
    expect(() => parseExperience(null)).toThrow();
    expect(() => parseExperience({})).toThrow();
    expect(parseExperience([])).toEqual([]);
  });

  test("company/role 모두 빈 항목은 제외한다", () => {
    const items = parseExperience([{ startDate: "2020-01" }, { company: "회사" }]);
    expect(items).toHaveLength(1);
  });

  test("highlights가 문자열 배열이 아니면 빈 배열로 처리한다", () => {
    const items = parseExperience([{ company: "회사", highlights: "not-array" }]);
    expect(items[0].highlights).toEqual([]);
  });
});

describe("parseExperience milestones/currentFocus", () => {
  test("유효한 milestones와 currentFocus를 보존한다", () => {
    const [item] = parseExperience([
      {
        company: "회사",
        milestones: [{ date: "2022-01", title: "입사", detail: "상세" }, { date: "2023", title: "이동" }],
        currentFocus: "집중",
      },
    ]);
    expect(item.milestones).toEqual([
      { date: "2022-01", title: "입사", detail: "상세" },
      { date: "2023", title: "이동", detail: undefined },
    ]);
    expect(item.currentFocus).toBe("집중");
  });

  test("날짜 형식이 틀리거나 title이 없는 milestone은 버리고, 남는 게 없으면 undefined", () => {
    const [item] = parseExperience([
      { company: "회사", milestones: [{ date: "2022-13", title: "x" }, { date: "2022-01", title: "" }, "bad"], currentFocus: 3 },
    ]);
    expect(item.milestones).toBeUndefined();
    expect(item.currentFocus).toBeUndefined();
  });
});

describe("parseProjects", () => {
  test("title 없는 항목은 제외한다", () => {
    const items = parseProjects([{ description: "설명만" }, { title: "프로젝트" }]);
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("프로젝트");
  });

  test("url이 문자열이 아니면 undefined", () => {
    const items = parseProjects([{ title: "p", url: 123 }]);
    expect(items[0].url).toBeUndefined();
  });
});

describe("parseGithub", () => {
  test("정상 데이터를 정규화한다", () => {
    const data = parseGithub({
      username: "x",
      repoCount: 10,
      starCount: 5,
      languages: [{ name: "TypeScript", count: 3 }],
      recentRepos: [
        { name: "repo", description: "d", stars: 2, language: "Go", url: "u", updatedAt: "t" },
      ],
      fetchedAt: "2026-06-09T00:00:00Z",
    });
    expect(data.repoCount).toBe(10);
    expect(data.languages).toHaveLength(1);
    expect(data.recentRepos[0].name).toBe("repo");
  });

  test("객체가 아니면 오류를 던진다", () => {
    expect(() => parseGithub(undefined)).toThrow();
  });

  test("잘못된 필수 숫자는 오류를 던진다", () => {
    expect(() => parseGithub({ repoCount: "열개", starCount: 0, languages: [], recentRepos: [] })).toThrow();
  });
});

describe("parseProfile iac", () => {
  test("metrics.iac를 파싱하고 없으면 undefined로 둔다", () => {
    const withIac = parseProfile({
      metrics: { tickets: 1, clusters: 2, iac: { terraformLines: 10, resources: 5, modules: 3, helmReleases: 2 } },
    });
    expect(withIac.metrics.iac).toEqual({ terraformLines: 10, resources: 5, modules: 3, helmReleases: 2, helm: [], areas: [] });
    expect(parseProfile({ metrics: { tickets: 1, clusters: 2 } }).metrics.iac).toBeUndefined();
  });
});

describe("parseProfile iac 분포", () => {
  test("helm·areas를 {name,count}로 파싱하고 잘못된 항목은 버린다", () => {
    const p = parseProfile({
      metrics: {
        iac: {
          terraformLines: 0, resources: 0, modules: 0, helmReleases: 0,
          helm: [{ name: "Istio", count: 12 }, { count: 3 }, "bad"],
          areas: [{ name: "IAM", count: 197 }],
        },
      },
    });
    expect(p.metrics.iac?.helm).toEqual([{ name: "Istio", count: 12 }]);
    expect(p.metrics.iac?.areas).toEqual([{ name: "IAM", count: 197 }]);
  });
});

describe("parseProfile lectures", () => {
  test("sessions를 파싱하고 role이 잘못된 항목은 버린다", () => {
    const p = parseProfile({
      metrics: {
        lectures: {
          since: "2024-04",
          sessions: [
            { year: 2024, role: "lead", topic: "EKS", detail: "중급" },
            { year: 2025, role: "assist", topic: "ECS" },
            { year: 2025, role: "??", topic: "bad" },
          ],
        },
      },
    });
    expect(p.metrics.lectures?.sessions).toEqual([
      { year: 2024, role: "lead", topic: "EKS", detail: "중급" },
      { year: 2025, role: "assist", topic: "ECS", detail: undefined },
    ]);
    expect(parseProfile({ metrics: {} }).metrics.lectures).toBeUndefined();
  });
});

describe("parseProfile ticketsByYear", () => {
  test("연도별 티켓 수를 파싱하고 잘못된 항목은 버린다", () => {
    const p = parseProfile({ metrics: { ticketsByYear: [{ year: 2025, count: 10 }, { year: "x", count: 3 }, 7] } });
    expect(p.metrics.ticketsByYear).toEqual([{ year: 2025, count: 10 }]);
    expect(parseProfile({ metrics: {} }).metrics.ticketsByYear).toBeUndefined();
  });
});

describe("parseCredly", () => {
  test("배지를 정규화한다", () => {
    const data = parseCredly({
      badges: [
        { id: "1", name: "SAA", issuer: "AWS", skills: ["AWS"], imageUrl: "i", url: "u", issuedAt: "2023-08-15" },
      ],
      fetchedAt: "t",
    });
    expect(data.badges).toHaveLength(1);
    expect(data.badges[0].name).toBe("SAA");
  });

  test("expiresAt을 보존하고 없으면 빈 문자열로 둔다", () => {
    const data = parseCredly({
      badges: [
        { name: "SAP", expiresAt: "2029-08-14" },
        { name: "신규" },
      ],
    });
    expect(data.badges[0].expiresAt).toBe("2029-08-14");
    expect(data.badges[1].expiresAt).toBe("");
  });

  test("객체가 아니면 오류를 던진다", () => {
    expect(() => parseCredly("bad")).toThrow();
  });
});

describe("parseBlog", () => {
  test("title 없는 글은 제외한다", () => {
    const data = parseBlog({ posts: [{ url: "u" }, { title: "글", url: "u2" }], fetchedAt: "t" });
    expect(data.posts).toHaveLength(1);
  });

  test("객체가 아니면 오류를 던진다", () => {
    expect(() => parseBlog(null)).toThrow();
  });
});


test("자격증 소스는 잘못된 필수 구조와 실제 빈 목록을 구별한다", () => {
  for (const raw of [{}, { badges: null }, { badges: "bad" }]) {
    expect(() => parseCredly(raw)).toThrow();
  }
  for (const raw of [null, {}, "bad"]) expect(() => parseCertifications(raw)).toThrow();
  // 이름 없는 배지 하나는 그 항목만 버리고 나머지는 유지한다.
  expect(parseCredly({ badges: [{}, { name: "A" }] }).badges.map((b) => b.name)).toEqual(["A"]);
  expect(parseCertifications([{}, { name: "B" }]).map((b) => b.name)).toEqual(["B"]);
  expect(parseCredly({ badges: [] }).badges).toEqual([]);
  expect(parseCertifications([])).toEqual([]);
  expect(() => parseProjects({})).toThrow();
  expect(parseProjects([])).toEqual([]);
  expect(() => parseProfile({ metrics: { iac: {} } })).toThrow();
});
