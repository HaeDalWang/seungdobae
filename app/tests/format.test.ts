import { expect, test, vi } from "vitest";
import { formatDate } from "../src/lib/format";

test("date-only는 시간대 변환 없이 그대로 표시한다", () => {
  const localDay = vi.spyOn(Date.prototype, "getDate").mockReturnValue(14);
  try {
    expect(formatDate("2023-08-15")).toBe("2023.08.15");
    expect(localDay).not.toHaveBeenCalled();
  } finally {
    localDay.mockRestore();
  }
  expect(formatDate("")).toBe("");
  expect(formatDate("invalid")).toBe("invalid");
  const timestamp = new Date("2026-11-30T12:00:00Z");
  expect(formatDate(timestamp.toISOString())).toBe(
    `${timestamp.getFullYear()}.${String(timestamp.getMonth() + 1).padStart(2, "0")}.${String(timestamp.getDate()).padStart(2, "0")}`
  );
});
