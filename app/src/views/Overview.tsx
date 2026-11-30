import ContentLayout from "@cloudscape-design/components/content-layout";
import Header from "@cloudscape-design/components/header";
import Container from "@cloudscape-design/components/container";
import Grid from "@cloudscape-design/components/grid";
import Box from "@cloudscape-design/components/box";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Link from "@cloudscape-design/components/link";
import Badge from "@cloudscape-design/components/badge";

import { useStrings } from "../i18n";
import { useProfile, useCredly, useCertifications, useProjects } from "../data/hooks";
import { HERO_BACKGROUND } from "../lib/theme";
import { calcCareerYears } from "../lib/career";
import { formatDate, formatNumber } from "../lib/format";
import KpiWidget from "../components/KpiWidget";
import ShareDonutChart from "../components/ShareDonutChart";
import ShareBarChart from "../components/ShareBarChart";
import { contactLinks } from "../lib/contact";
import DetailToggle from "../components/DetailToggle";
import { summarizeLectures } from "../lib/lectures";
import DataBoundary from "../components/DataBoundary";

// 집계 로직 공개 위치. 숫자의 산출 방식을 면접관이 직접 검증할 수 있도록 소스를 가리킨다.
const METRICS_SCRIPT_URL =
  "https://github.com/HaeDalWang/seungdobae/blob/main/app/scripts/local-metrics.mjs";

export default function Overview() {
  const t = useStrings();
  const profile = useProfile();
  const credly = useCredly();
  const certifications = useCertifications();
  const projects = useProjects();

  const certLoading = credly.loading || certifications.loading;
  const certError = credly.error || certifications.error;
  const measuredAt = profile.data.metrics.measuredAt;
  const measuredAtCaption = measuredAt ? `${formatDate(measuredAt)} ${t.overview.measuredAtSuffix}` : "";
  const careerYears = calcCareerYears(profile.data.careerStartDate);
  const featured = projects.data.find((p) => p.featured);
  // 자격증 수 = Credly 자동 수집 + 수동(외부 발급) 합산.
  const certCount = credly.data.badges.length + certifications.data.length;
  // 자격증 이름 목록. "4개"라는 숫자보다 제3자(Credly 등)가 검증 가능한 이름이 신뢰를 준다.
  const certNames = [
    ...credly.data.badges.map((b) => b.name),
    ...certifications.data.map((c) => c.name),
  ];

  // KPI 4종: 경력연차 · 누적 티켓 · 지원 클러스터 · 자격증
  // GitHub repo/star는 개발 지표라 헤드라인에서 제외, 운영 성과를 전면에 둔다.
  const kpis = [
    { value: String(careerYears), label: t.overview.careerYears, unit: t.overview.careerUnit, state: profile },
    {
      value: formatNumber(profile.data.metrics.tickets),
      label: t.overview.ticketCount,
      unit: t.overview.ticketUnit,
      state: profile,
    },
    {
      value: formatNumber(profile.data.metrics.clusters),
      label: t.overview.clusterCount,
      unit: t.overview.clusterUnit,
      state: profile,
    },
    {
      value: formatNumber(certCount),
      label: t.overview.certCount,
      unit: t.overview.certUnit,
      state: { loading: certLoading, error: certError },
    },
  ];

  const iac = profile.data.metrics.iac;
  const iacKpis = iac
    ? [
        { value: formatNumber(iac.terraformLines), label: t.overview.iacLines, unit: t.overview.iacLinesUnit },
        { value: formatNumber(iac.resources), label: t.overview.iacResources, unit: t.overview.iacCountUnit },
        { value: formatNumber(iac.modules), label: t.overview.iacModules, unit: t.overview.iacCountUnit },
        { value: formatNumber(iac.helmReleases), label: t.overview.iacHelm, unit: t.overview.iacCountUnit },
      ]
    : [];

  const lectures = profile.data.metrics.lectures;
  const lectureSummary = lectures ? summarizeLectures(lectures.sessions) : null;
  const lectureKpis = lectureSummary
    ? [
        { value: formatNumber(lectureSummary.total), label: t.overview.lecturesTotal, unit: t.overview.lecturesUnit },
        { value: formatNumber(lectureSummary.lead), label: t.overview.lecturesLead, unit: t.overview.lecturesUnit },
        { value: formatNumber(lectureSummary.assist), label: t.overview.lecturesAssist, unit: t.overview.lecturesUnit },
      ]
    : [];
  const sessionYears = lectures
    ? [...new Set(lectures.sessions.map((x) => x.year))].sort((a, b) => a - b)
    : [];
  const ticketsByYear = (profile.data.metrics.ticketsByYear ?? []).filter((y) => y.count > 0);
  const contacts = contactLinks(profile.data.contact);

  return (
    <ContentLayout
      defaultPadding
      headerVariant="high-contrast"
      headerBackgroundStyle={HERO_BACKGROUND}
      header={
        <SpaceBetween size="l">
          <Header variant="h1" description={profile.data.title}>
            {profile.data.name || t.overview.title}
          </Header>
          <DataBoundary
            loading={profile.loading}
            error={profile.error}
            isEmpty={profile.data.bio === ""}
          >
            <Box variant="p" fontSize="heading-s">
              {profile.data.bio}
            </Box>
          </DataBoundary>
          <SpaceBetween size="s">
            <Grid
              gridDefinition={[
                { colspan: { default: 6, xs: 3 } },
                { colspan: { default: 6, xs: 3 } },
                { colspan: { default: 6, xs: 3 } },
                { colspan: { default: 6, xs: 3 } },
              ]}
            >
              {kpis.map((kpi) => (
                <DataBoundary
                  key={kpi.label}
                  loading={kpi.state.loading}
                  error={kpi.state.error}
                >
                  <KpiWidget value={kpi.value} label={kpi.label} unit={kpi.unit} />
                </DataBoundary>
              ))}
            </Grid>
            <Box variant="small">{t.overview.summaryDescription}{measuredAtCaption ? ` · ${measuredAtCaption}` : ""}</Box>
            {ticketsByYear.length > 0 ? (
              <DetailToggle title={t.overview.ticketsDetail}>
                <SpaceBetween size="xxs">
                  <span>{t.overview.ticketsBasis}</span>
                  {ticketsByYear.map((y) => (
                    <span key={y.year}>
                      {y.year} · {formatNumber(y.count)}
                      {t.overview.ticketsYearUnit}
                    </span>
                  ))}
                </SpaceBetween>
              </DetailToggle>
            ) : null}
          </SpaceBetween>
          {contacts.length > 0 ? (
            <SpaceBetween size="m" direction="horizontal">
              {contacts.map((link) => (
                <Link
                  key={link.key}
                  href={link.href}
                  external={link.external}
                  externalIconAriaLabel={t.common.externalLink}
                  fontSize="body-s"
                >
                  {t.contact[link.key]}
                </Link>
              ))}
            </SpaceBetween>
          ) : null}
        </SpaceBetween>
      }
      secondaryHeader={
        <Container header={<Header variant="h2">{t.overview.trustTitle}</Header>}>
          <SpaceBetween size="s">
            <Box variant="p">{t.overview.trustBody}</Box>
            <Link href={METRICS_SCRIPT_URL} external variant="primary">
              {t.overview.trustLinkLabel}
            </Link>
          </SpaceBetween>
        </Container>
      }
    >
      <SpaceBetween size="l">
        <DataBoundary loading={projects.loading} error={projects.error}>
          {featured ? (
            <Container
              header={
                <Header
                  variant="h2"
                  description={featured.tagline}
                  actions={
                    featured.url ? (
                      <Link href={featured.url} external variant="primary">
                        {t.projects.viewRepo}
                      </Link>
                    ) : undefined
                  }
                >
                  {t.overview.featuredWork} · {featured.title}
                </Header>
              }
            >
              <SpaceBetween size="m">
                <Box variant="p">{featured.description}</Box>
                {featured.badges && featured.badges.length > 0 ? (
                  <SpaceBetween size="xs" direction="horizontal">
                    {featured.badges.map((badge) => (
                      <Badge key={badge} color="green">
                        {badge}
                      </Badge>
                    ))}
                  </SpaceBetween>
                ) : null}
                {featured.results && featured.results.length > 0 ? (
                  <div>
                    <Box variant="awsui-key-label" margin={{ bottom: "xxs" }}>
                      {t.overview.results}
                    </Box>
                    <ul style={{ margin: 0, paddingInlineStart: "1.1rem" }}>
                      {featured.results.map((r) => (
                        <li key={r}>
                          <Box variant="span">{r}</Box>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {featured.stack.length > 0 ? (
                  <Box variant="small" color="text-body-secondary">
                    {featured.stack.join(" · ")}
                  </Box>
                ) : null}
              </SpaceBetween>
            </Container>
          ) : null}
        </DataBoundary>

        {iacKpis.length > 0 ? (
          <Container
            header={
              <Header variant="h2" description={`${t.overview.iacDescription}${measuredAtCaption ? ` · ${measuredAtCaption}` : ""}`}>
                {t.overview.iacTitle}
              </Header>
            }
          >
            <Grid
              gridDefinition={[
                { colspan: { default: 6, xs: 3 } },
                { colspan: { default: 6, xs: 3 } },
                { colspan: { default: 6, xs: 3 } },
                { colspan: { default: 6, xs: 3 } },
              ]}
            >
              {iacKpis.map((kpi) => (
                <KpiWidget key={kpi.label} value={kpi.value} label={kpi.label} unit={kpi.unit} />
              ))}
            </Grid>
          </Container>
        ) : null}

        <Grid gridDefinition={[{ colspan: { default: 12, m: 6 } }, { colspan: { default: 12, m: 6 } }]}>
          {certNames.length > 0 || certLoading || certError ? (
            <Container
              header={
                <Header variant="h2" description={t.overview.certListDescription}>
                  {t.overview.certListTitle}
                </Header>
              }
            >
              <SpaceBetween size="xs" direction="horizontal">
                {[credly, certifications].map((source, index) => (
                  <DataBoundary key={index} loading={source.loading} error={source.error}>
                    {(index === 0 ? credly.data.badges : certifications.data).map((badge) => (
                      <Badge key={badge.name} color="blue">{badge.name}</Badge>
                    ))}
                  </DataBoundary>
                ))}
              </SpaceBetween>
            </Container>
          ) : null}
          {lectureKpis.length > 0 ? (
            <Container
              header={
                <Header variant="h2" description={t.overview.lecturesDescription}>
                  {t.overview.lecturesTitle}
                </Header>
              }
            >
              <SpaceBetween size="m">
                <Grid
                  gridDefinition={[
                    { colspan: { default: 4, xs: 3 } },
                    { colspan: { default: 4, xs: 3 } },
                    { colspan: { default: 4, xs: 3 } },
                  ]}
                >
                  {lectureKpis.map((kpi) => (
                    <KpiWidget key={kpi.label} value={kpi.value} label={kpi.label} unit={kpi.unit} />
                  ))}
                </Grid>
                <Box variant="small" color="text-body-secondary">
                  {t.overview.lecturesSince} · {t.overview.lecturesTopics}
                </Box>
                {lectures ? (
                  <DetailToggle title={t.overview.lecturesDetail}>
                    <SpaceBetween size="xs">
                      {sessionYears.map((year) => (
                        <div key={year}>
                          <Box variant="awsui-key-label">{year}</Box>
                          <ul style={{ margin: 0, paddingInlineStart: "1.1rem" }}>
                            {lectures.sessions
                              .filter((x) => x.year === year)
                              .map((x, i) => (
                                <li key={`${year}-${i}`}>
                                  {x.role === "lead" ? t.overview.lecturesLead : t.overview.lecturesAssist} · {x.topic}
                                  {x.detail ? ` — ${x.detail}` : ""}
                                </li>
                              ))}
                          </ul>
                        </div>
                      ))}
                    </SpaceBetween>
                  </DetailToggle>
                ) : null}
              </SpaceBetween>
            </Container>
          ) : null}
        </Grid>

        {iac?.helm && iac.helm.length > 0 && iac.areas && iac.areas.length > 0 ? (
          <Container
            header={
              <Header variant="h2" description={t.overview.techDescription}>
                {t.overview.techTitle}
              </Header>
            }
          >
            <Grid gridDefinition={[{ colspan: { default: 12, s: 6 } }, { colspan: { default: 12, s: 6 } }]}>
              <SpaceBetween size="xs">
                <Box variant="h3">{t.overview.techHelm}</Box>
                <ShareBarChart title={t.overview.techHelm} shares={iac.helm} />
              </SpaceBetween>
              <SpaceBetween size="xs">
                <Box variant="h3">{t.overview.techAreas}</Box>
                <ShareDonutChart title={t.overview.techAreas} shares={iac.areas} />
              </SpaceBetween>
            </Grid>
          </Container>
        ) : null}
      </SpaceBetween>
    </ContentLayout>
  );
}
