/**
 * 런타임 데이터 검증. public/data/*.json은 외부 입력이므로 신뢰하지 않는다.
 * 필수 구조가 어긋나면 오류를 던져 로더가 실패와 빈 데이터를 구분한다.
 *
 * 의존성 없이 가벼운 타입 가드로 구현한다 (KISS).
 */
import {
  type Profile,
  type ExperienceItem,
  type ProjectItem,
  type GithubData,
  type GithubRepo,
  type LanguageStat,
  type CredlyData,
  type CredlyBadge,
  type BlogData,
  type BlogPost,
  type TechShare,
  type LectureSession,
  type YearCount,
  type Milestone,
} from "./types";

type Rec = Record<string, unknown>;

function isObject(v: unknown): v is Rec {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}
function num(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}
function strArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}
function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function requireCount(value: unknown, field: string): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid ${field}`);
  }
}

function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/* ===== 수동 데이터 ===== */

/** [{name, count}] 배열을 검증한다. name이 없거나 count가 숫자가 아닌 항목은 버린다. */
function parseShares(raw: unknown): TechShare[] {
  return asArray(raw)
    .filter(isObject)
    .map((item) => ({ name: str(item.name), count: num(item.count) }))
    .filter((item) => item.name !== "" && item.count > 0);
}

function parseSessions(raw: unknown): LectureSession[] {
  return asArray(raw)
    .filter(isObject)
    .filter((item) => item.role === "lead" || item.role === "assist")
    .map((item) => ({
      year: num(item.year),
      role: item.role as LectureSession["role"],
      topic: str(item.topic),
      detail: typeof item.detail === "string" ? item.detail : undefined,
    }))
    .filter((item) => item.year > 0 && item.topic !== "");
}

function parseYearCounts(raw: unknown): YearCount[] {
  return asArray(raw)
    .filter(isObject)
    .map((item) => ({ year: num(item.year), count: num(item.count) }))
    .filter((item) => item.year > 0);
}

export function parseProfile(raw: unknown): Profile {
  if (!isObject(raw) || !isObject(raw.metrics)) throw new Error("Invalid profile.metrics");
  for (const key of ["name", "title", "bio"]) {
    if (typeof raw[key] !== "string") throw new Error(`Invalid profile.${key}`);
  }
  if (!isDateOnly(raw.careerStartDate)) throw new Error("Invalid profile.careerStartDate");
  for (const key of ["tickets", "clusters"]) requireCount(raw.metrics[key], `metrics.${key}`);
  if (raw.metrics.iac !== undefined) {
    if (!isObject(raw.metrics.iac)) throw new Error("Invalid metrics.iac");
    for (const key of ["terraformLines", "resources", "modules", "helmReleases"]) {
      requireCount(raw.metrics.iac[key], `metrics.iac.${key}`);
    }
  }
  if (raw.metrics.measuredAt !== undefined && !isDateOnly(raw.metrics.measuredAt)) {
    throw new Error("Invalid metrics.measuredAt");
  }
  const contact = isObject(raw.contact) ? raw.contact : {};
  const metrics = isObject(raw.metrics) ? raw.metrics : {};
  return {
    name: str(raw.name),
    title: str(raw.title),
    bio: str(raw.bio),
    careerStartDate: str(raw.careerStartDate),
    metrics: {
      measuredAt: typeof metrics.measuredAt === "string" ? metrics.measuredAt : undefined,
      tickets: num(metrics.tickets),
      clusters: num(metrics.clusters),
      iac: isObject(metrics.iac)
        ? {
            terraformLines: num(metrics.iac.terraformLines),
            resources: num(metrics.iac.resources),
            modules: num(metrics.iac.modules),
            helmReleases: num(metrics.iac.helmReleases),
            helm: parseShares(metrics.iac.helm),
            areas: parseShares(metrics.iac.areas),
          }
        : undefined,
      lectures: isObject(metrics.lectures)
        ? { since: str(metrics.lectures.since), sessions: parseSessions(metrics.lectures.sessions) }
        : undefined,
      ticketsByYear: Array.isArray(metrics.ticketsByYear) ? parseYearCounts(metrics.ticketsByYear) : undefined,
    },
    contact: {
      email: typeof contact.email === "string" ? contact.email : undefined,
      github: typeof contact.github === "string" ? contact.github : undefined,
      linkedin: typeof contact.linkedin === "string" ? contact.linkedin : undefined,
      location: typeof contact.location === "string" ? contact.location : undefined,
    },
  };
}

const MILESTONE_DATE = /^\d{4}(-(0[1-9]|1[0-2]))?$/;

/** date 형식(YYYY·YYYY-MM)이 틀리거나 title이 없는 항목은 버린다. */
function parseMilestones(raw: unknown): Milestone[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items = raw
    .filter(isObject)
    .map((m) => ({
      date: str(m.date),
      title: str(m.title),
      detail: typeof m.detail === "string" ? m.detail : undefined,
    }))
    .filter((m) => MILESTONE_DATE.test(m.date) && m.title !== "");
  return items.length > 0 ? items : undefined;
}

export function parseExperience(raw: unknown): ExperienceItem[] {
  if (!Array.isArray(raw)) throw new Error("Invalid experience");
  return asArray(raw)
    .filter(isObject)
    .map((item) => ({
      company: str(item.company),
      role: str(item.role),
      startDate: str(item.startDate),
      endDate: typeof item.endDate === "string" ? item.endDate : null,
      highlights: strArray(item.highlights),
      milestones: parseMilestones(item.milestones),
      currentFocus: typeof item.currentFocus === "string" && item.currentFocus !== "" ? item.currentFocus : undefined,
    }))
    .filter((item) => item.company !== "" || item.role !== "");
}

export function parseProjects(raw: unknown): ProjectItem[] {
  if (!Array.isArray(raw)) throw new Error("Invalid projects");
  return asArray(raw)
    .filter(isObject)
    .map((item) => ({
      title: str(item.title),
      description: str(item.description),
      stack: strArray(item.stack),
      url: typeof item.url === "string" ? item.url : undefined,
      featured: item.featured === true,
      tagline: typeof item.tagline === "string" ? item.tagline : undefined,
      badges: strArray(item.badges),
      results: strArray(item.results),
    }))
    .filter((item) => item.title !== "");
}

/* ===== 자동 데이터 ===== */

function parseRepo(raw: unknown): GithubRepo | null {
  if (!isObject(raw)) return null;
  const name = str(raw.name);
  if (name === "") return null;
  return {
    name,
    description: str(raw.description),
    stars: num(raw.stars),
    language: typeof raw.language === "string" ? raw.language : null,
    url: str(raw.url),
    updatedAt: str(raw.updatedAt),
  };
}

function parseLanguageStat(raw: unknown): LanguageStat | null {
  if (!isObject(raw)) return null;
  const name = str(raw.name);
  if (name === "") return null;
  return { name, count: num(raw.count) };
}

export function parseGithub(raw: unknown): GithubData {
  if (!isObject(raw) || !Array.isArray(raw.languages) || !Array.isArray(raw.recentRepos)) {
    throw new Error("Invalid github");
  }
  requireCount(raw.repoCount, "github.repoCount");
  requireCount(raw.starCount, "github.starCount");
  return {
    username: str(raw.username),
    repoCount: num(raw.repoCount),
    starCount: num(raw.starCount),
    languages: asArray(raw.languages)
      .map(parseLanguageStat)
      .filter((x): x is LanguageStat => x !== null),
    recentRepos: asArray(raw.recentRepos)
      .map(parseRepo)
      .filter((x): x is GithubRepo => x !== null),
    fetchedAt: str(raw.fetchedAt),
  };
}

/** 이름 없는 배지 하나 때문에 목록 전체가 사라지지 않도록 그 항목만 버린다. */
function parseBadge(raw: unknown): CredlyBadge | null {
  if (!isObject(raw)) return null;
  const name = str(raw.name);
  if (name === "") return null;
  return {
    id: str(raw.id),
    name,
    issuer: str(raw.issuer),
    skills: strArray(raw.skills),
    imageUrl: str(raw.imageUrl),
    url: str(raw.url),
    issuedAt: str(raw.issuedAt),
    expiresAt: str(raw.expiresAt),
  };
}

export function parseCredly(raw: unknown): CredlyData {
  if (!isObject(raw) || !Array.isArray(raw.badges)) throw new Error("Invalid credly.badges");
  return {
    badges: raw.badges.map(parseBadge).filter((x): x is CredlyBadge => x !== null),
    fetchedAt: str(raw.fetchedAt),
  };
}

/**
 * 수동 자격증 파일(certifications.json)을 파싱한다.
 * Credly 공개 API가 노출하지 않는 외부 발급("Other") 배지를 직접 채운다.
 * Credly와 동일한 CredlyBadge 형태라 뷰에서 그대로 병합 가능하다.
 */
export function parseCertifications(raw: unknown): CredlyBadge[] {
  if (!Array.isArray(raw)) throw new Error("Invalid certifications");
  return raw.map(parseBadge).filter((x): x is CredlyBadge => x !== null);
}

function parsePost(raw: unknown): BlogPost | null {
  if (!isObject(raw)) return null;
  const title = str(raw.title);
  if (title === "") return null;
  return {
    title,
    url: str(raw.url),
    publishedAt: str(raw.publishedAt),
  };
}

export function parseBlog(raw: unknown): BlogData {
  if (!isObject(raw) || !Array.isArray(raw.posts)) throw new Error("Invalid blog.posts");
  return {
    posts: asArray(raw.posts)
      .map(parsePost)
      .filter((x): x is BlogPost => x !== null),
    fetchedAt: str(raw.fetchedAt),
  };
}
