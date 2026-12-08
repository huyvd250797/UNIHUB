"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import {
  allColumns,
  labelFor,
  defaultColumns,
  type ColumnKey,
  type Student,
} from "@/lib/student";
export function ColumnPicker({
  students,
  value,
  onChange,
}: {
  students: Student[];
  value: ColumnKey[];
  onChange: (v: ColumnKey[]) => void;
}) {
  const available = allColumns(students);
  const move = (i: number, d: number) => {
    const v = [...value];
    [v[i], v[i + d]] = [v[i + d], v[i]];
    onChange(v);
  };
  return (
    <>
      <div className="column-tools">
        <button className="text-button" onClick={() => onChange(available)}>
          Chọn tất cả ({available.length})
        </button>
        <button
          className="text-button"
          onClick={() => onChange([...defaultColumns])}
        >
          6 cột mặc định
        </button>
      </div>
      <div className="column-layout">
        <div>
          <h3>Trường có sẵn</h3>
          <div className="column-options">
            {available.map((k) => (
              <label className="checkbox-row" key={k}>
                <input
                  type="checkbox"
                  checked={value.includes(k)}
                  onChange={(e) =>
                    onChange(
                      e.target.checked
                        ? [...value, k]
                        : value.filter((c) => c !== k),
                    )
                  }
                />
                <span>{labelFor(k)}</span>
              </label>
            ))}
          </div>
        </div>
        <div>
          <h3>
            Thứ tự xuất hiện <BadgeCount n={value.length} />
          </h3>
          <div className="column-order">
            {value.map((k, i) => (
              <div key={k}>
                <span className="order-index">{i + 1}</span>
                <span>{labelFor(k)}</span>
                <button
                  className="icon-button"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  aria-label={`Đưa ${labelFor(k)} lên`}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  className="icon-button"
                  disabled={i === value.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label={`Đưa ${labelFor(k)} xuống`}
                >
                  <ArrowDown size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
function BadgeCount({ n }: { n: number }) {
  return <span className="count-pill">{n}</span>;
}
