export async function api<T = any>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
    cache: "no-store",
  });
  const data = await response
    .json()
    .catch(() => ({ error: "Máy chủ không trả dữ liệu hợp lệ." }));
  if (!response.ok)
    throw new Error(data.error || "Không hoàn tất được yêu cầu.");
  return data as T;
}
