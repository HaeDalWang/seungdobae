/**
 * 사이트 데이터 모델.
 *
 * - 수동 데이터(profile/experience/projects): 사람이 사실만 채운다.
 * - 자동 데이터(github/credly/blog): CI가 빌드 시점에 수집해 덮어쓴다.
 *
 * 모든 타입은 수집 스크립트의 출력과 뷰의 소비 형태를 동시에 규정한다.
 */

/* ===== 수동 데이터 ===== */

export interface ContactInfo {
  email?: string;
  github?: string;
  linkedin?: string;
  location?: string;
}

/** 사람이 직접 입력하는 운영 성과 지표. 개요 KPI로 노출된다. */
export interface ProfileMetrics {
  /** 로컬 지표 집계일 (YYYY-MM-DD). */
  measuredAt?: string;
  /** 누적 처리한 기술 지원 티켓 수. */
  tickets: number;
  /** 24/7 On-Call(알람 기반 대응) 대상 EKS 클러스터 수 (대리 운영 포함). */
  clusters: number;
  /** 고객 환경 IaC 규모(로컬 집계). 없으면 표시하지 않는다. */
  iac?: IacMetrics;
  /** 세미나·강의 이력. 없으면 표시하지 않는다. */
  lectures?: LectureMetrics;
  /** Zendesk 담당 티켓의 생성 연도별 수 (로컬 집계). */
  ticketsByYear?: YearCount[];
}

export interface LectureSession {
  year: number;
  /** lead = 주강사, assist = 보조 강사. */
  role: "lead" | "assist";
  topic: string;
  detail?: string;
}

export interface LectureMetrics {
  /** 시작 시점 (YYYY-MM). */
  since: string;
  sessions: LectureSession[];
}

export interface YearCount {
  year: number;
  count: number;
}

export interface IacMetrics {
  terraformLines: number;
  resources: number;
  modules: number;
  helmReleases: number;
  /** Helm 릴리스의 오픈소스 제품별 개수 (상위 + 기타). */
  helm?: TechShare[];
  /** Terraform 리소스의 영역별 개수 (상위 + 기타). */
  areas?: TechShare[];
}

export interface TechShare {
  name: string;
  count: number;
}

export interface Profile {
  name: string;
  title: string;
  bio: string;
  /** 경력 연차 자동 계산 기준일 (YYYY-MM-DD). */
  careerStartDate: string;
  metrics: ProfileMetrics;
  contact: ContactInfo;
}

export interface Milestone {
  /** YYYY-MM 또는 YYYY. */
  date: string;
  title: string;
  detail?: string;
}

export interface ExperienceItem {
  company: string;
  role: string;
  /** YYYY-MM 또는 YYYY-MM-DD. */
  startDate: string;
  /** 진행 중이면 null. */
  endDate: string | null;
  /** 성과/업무 요약 bullet. */
  highlights: string[];
  /** 직무 단계 이력. 있으면 타임라인에서 입사 이벤트 대신 쓴다. */
  milestones?: Milestone[];
  /** 현재 집중하는 일. endDate가 null인 경력에만 의미가 있다. */
  currentFocus?: string;
}

export interface ProjectItem {
  title: string;
  description: string;
  stack: string[];
  /** 외부 링크 (레포/데모 등). 없으면 생략. */
  url?: string;
  /** 대표 작업 여부. true면 개요 스포트라이트 + 프로젝트 상단에 격상 노출. */
  featured?: boolean;
  /** 개요 스포트라이트용 한 줄 요약. featured 항목에만 사용. */
  tagline?: string;
  /** 검증 시그널 칩 (예: "고객 prod 무중단 검증", "사내 모범사례"). */
  badges?: string[];
  /** 측정된 성과 지표. featured 카드에 "측정 결과" 섹션으로 강조 노출. */
  results?: string[];
}

/* ===== 자동 데이터 ===== */

export interface GithubRepo {
  name: string;
  description: string;
  stars: number;
  language: string | null;
  url: string;
  /** ISO 8601. */
  updatedAt: string;
}

export interface LanguageStat {
  name: string;
  /** 해당 언어를 주 언어로 쓰는 저장소 수. */
  count: number;
}

export interface GithubData {
  username: string;
  repoCount: number;
  starCount: number;
  languages: LanguageStat[];
  recentRepos: GithubRepo[];
  /** 수집 시각 ISO 8601. */
  fetchedAt: string;
}

export interface CredlyBadge {
  id: string;
  name: string;
  issuer: string;
  skills: string[];
  imageUrl: string;
  url: string;
  /** YYYY-MM-DD. */
  issuedAt: string;
  /** YYYY-MM-DD. 갱신 시 연장되는 값. 만료 없음/미상이면 빈 문자열. */
  expiresAt: string;
}

export interface CredlyData {
  badges: CredlyBadge[];
  fetchedAt: string;
}

export interface BlogPost {
  title: string;
  url: string;
  /** ISO 8601. */
  publishedAt: string;
}

export interface BlogData {
  posts: BlogPost[];
  fetchedAt: string;
}

/* ===== 빈 상태 fallback ===== */
/** fetch 실패·데이터 부재 시 UI가 깨지지 않도록 안전한 기본값을 제공한다. */

export const EMPTY_PROFILE: Profile = {
  name: "",
  title: "",
  bio: "",
  careerStartDate: "",
  metrics: { tickets: 0, clusters: 0 },
  contact: {},
};

export const EMPTY_GITHUB: GithubData = {
  username: "",
  repoCount: 0,
  starCount: 0,
  languages: [],
  recentRepos: [],
  fetchedAt: "",
};

export const EMPTY_CREDLY: CredlyData = {
  badges: [],
  fetchedAt: "",
};

export const EMPTY_BLOG: BlogData = {
  posts: [],
  fetchedAt: "",
};
