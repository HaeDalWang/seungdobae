import { describe, expect, test } from "vitest";
// @ts-expect-error .mjs 스크립트는 타입 선언이 없다
import { buildYearQueries, countClusters, parseConf, parseExcludeList, scanIac } from "../scripts/local-metrics.mjs";

// @ts-expect-error Node built-in 타입 선언은 설치하지 않는다
import { chmodSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
// @ts-expect-error Node built-in 타입 선언은 설치하지 않는다
import { tmpdir } from "node:os";
// @ts-expect-error Node built-in 타입 선언은 설치하지 않는다
import { join } from "node:path";

const cluster = (name: string, server: string) => ({ name, cluster: { server } });
const ctx = (name: string, clusterName: string) => ({ name, context: { cluster: clusterName } });

describe("countClusters", () => {
  test("제외 목록의 context가 가리키는 서버는 다른 이름의 context로도 세지 않는다", () => {
    const kube = {
      clusters: [cluster("a", "https://a.eks.amazonaws.com"), cluster("b", "https://b.eks.amazonaws.com")],
      contexts: [ctx("a-ctx", "a"), ctx("a-alias", "a"), ctx("b-ctx", "b")],
    };
    expect(countClusters(kube, parseExcludeList("# 주석\n a-alias \n\n"))).toBe(1);
    expect(countClusters(kube)).toBe(2);
  });

  test("같은 서버를 가리키는 context는 한 번만 센다", () => {
    const kube = {
      clusters: [cluster("a", "https://a.eks.amazonaws.com")],
      contexts: [ctx("a-ctx", "a"), ctx("arn:alias", "a")],
    };
    expect(countClusters(kube)).toBe(1);
  });

  test("poc·kind·로컬 클러스터는 제외한다", () => {
    const kube = {
      clusters: [
        cluster("a", "https://a.eks.amazonaws.com"),
        cluster("p", "https://p.eks.amazonaws.com"),
        cluster("k", "https://127.0.0.1:6443"),
      ],
      contexts: [ctx("a-prod", "a"), ctx("eks-poc", "p"), ctx("kind-test", "k")],
    };
    expect(countClusters(kube)).toBe(1);
  });

  test("context가 없는 빈 설정은 0이다", () => {
    expect(countClusters({})).toBe(0);
  });
});

describe("parseConf", () => {
  test("주석·빈 줄을 건너뛰고 첫 '='로만 분리한다", () => {
    expect(parseConf("# c\n\nA=b=c\nD = e ")).toEqual({ A: "b=c", D: "e" });
  });
});

describe("scanIac", () => {
  test("tf 리소스·모듈·helm_release와 줄 수를 집계하고 .terraform은 건너뛴다", () => {
    const root = "tests/fixtures/iac"; // vitest는 app/에서 실행된다
    expect(scanIac(root)).toEqual({
      terraformLines: 8,
      resources: 3,
      modules: 1,
      helmReleases: 2,
      helm: [
        { name: "Prometheus", count: 1 },
        { name: "기타", count: 1 },
      ],
      areas: [
        { name: "Helm", count: 2 },
        { name: "S3", count: 1 },
      ],
    });
  });

  test("루트가 없으면 오류를 던진다", () => {
    expect(() => scanIac("/no/such/dir/for/iac/test")).toThrow();
  });

  test("하위 디렉토리를 읽을 수 없으면 부분 집계를 반환하지 않는다", () => {
    const root = mkdtempSync(join(tmpdir(), "iac-test-"));
    const child = join(root, "required");
    mkdirSync(child);
    chmodSync(child, 0);
    try {
      expect(() => scanIac(root)).toThrow();
    } finally {
      chmodSync(child, 0o700);
      rmSync(root, { recursive: true });
    }
  });
});

describe("buildYearQueries", () => {
  test("연도별 생성일 범위 쿼리를 만든다", () => {
    expect(buildYearQueries(2023, 2024)).toEqual([
      { year: 2023, query: "created>2022-12-31 created<2024-01-01" },
      { year: 2024, query: "created>2023-12-31 created<2025-01-01" },
    ]);
  });
});
