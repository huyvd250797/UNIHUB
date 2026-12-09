import { randomUUID } from "node:crypto";
import { AppError, type Proof } from "../lib/contracts";
import type { EpuConnector } from "./epu";
import type { Session } from "./sessions";
export function newProof(
  classId: string,
  classLabel: string,
  manualExpected: number | null,
): Proof {
  return {
    id: randomUUID(),
    state: "running",
    classId,
    classLabel,
    startedAt: new Date().toISOString(),
    expected: null,
    manualExpected,
    fetched: 0,
    pages: 0,
    detailsRead: 0,
    detailTarget: 0,
    addressPresent: 0,
    addressMissing: 0,
    duplicateCount: 0,
    countMatches: null,
    manualCountMatches: null,
    message: "Đang đọc trang đầu từ eOffice…",
  };
}
export async function runProof(
  session: Pick<Session, "cancel" | "run">,
  connector: Pick<EpuConnector, "query" | "detail">,
  proof: Proof,
  allAddresses: boolean,
  maxRecords = 500,
) {
  const ids = new Set<string>();
  const codes = new Set<string>();
  try {
    for (let page = 1; page <= 100; page++) {
      if (session.cancel) {
        proof.state = "cancelled";
        proof.message = "Đã dừng theo yêu cầu. Kết quả chưa đầy đủ.";
        return;
      }
      const data = await session.run(() =>
        connector.query(proof.classId, page),
      );
      if (proof.expected !== null && proof.expected !== data.total)
        throw new AppError(
          "SOURCE_CHANGED",
          "Tổng số bản ghi nguồn thay đổi trong lúc đọc. Hãy chạy lại.",
        );
      proof.expected = data.total;
      proof.pages++;
      proof.detailTarget = allAddresses
        ? Math.min(data.total, maxRecords)
        : Math.min(data.total, 3);
      for (const student of data.items) {
        if (session.cancel) {
          proof.state = "cancelled";
          proof.message = "Đã dừng theo yêu cầu. Kết quả chưa đầy đủ.";
          return;
        }
        if (ids.has(student.id) || codes.has(student.code)) {
          proof.duplicateCount++;
          continue;
        }
        if (proof.fetched >= maxRecords) {
          proof.state = "incomplete";
          proof.message = `Đã chạm giới hạn thử nghiệm ${maxRecords} sinh viên. Chưa lấy đủ lớp.`;
          return;
        }
        ids.add(student.id);
        codes.add(student.code);
        proof.fetched++;
        proof.message = `Đã đọc ${proof.fetched}/${data.total} sinh viên · ${proof.detailsRead} chi tiết.`;
        if (proof.detailsRead < proof.detailTarget) {
          const detail = await session.run(() => connector.detail(student.id));
          proof.detailsRead++;
          if (Object.values(detail.address).some(Boolean))
            proof.addressPresent++;
          else proof.addressMissing++;
        }
      }
      if (page >= data.totalPages) {
        proof.countMatches =
          proof.fetched === data.total && proof.duplicateCount === 0;
        proof.manualCountMatches =
          proof.manualExpected === null
            ? null
            : proof.fetched === proof.manualExpected;
        const complete =
          proof.countMatches &&
          proof.manualCountMatches !== false &&
          proof.detailsRead === proof.detailTarget;
        proof.state = complete ? "complete" : "incomplete";
        proof.message = complete
          ? "Đã đọc đủ theo tổng số nguồn trả về. Đối chiếu nội dung với eOffice trước khi nghiệm thu."
          : "Có chênh lệch số lượng, bản ghi trùng hoặc chi tiết chưa đủ. Chưa nghiệm thu.";
        return;
      }
      if (proof.fetched >= maxRecords) {
        proof.state = "incomplete";
        proof.message = `Đã chạm giới hạn ${maxRecords} sinh viên; chưa đọc hết kết quả.`;
        return;
      }
    }
    proof.state = "incomplete";
    proof.message = "Chạm giới hạn 100 trang. Chưa đọc hết dữ liệu.";
  } catch (error) {
    if (session.cancel) {
      proof.state = "cancelled";
      proof.message = "Đã dừng. Kết quả chưa đầy đủ.";
    } else {
      proof.state = "failed";
      proof.message =
        error instanceof AppError
          ? error.message
          : "Không hoàn tất kết nối nguồn. Kết quả chưa đầy đủ.";
    }
  } finally {
    proof.endedAt = new Date().toISOString();
  }
}
