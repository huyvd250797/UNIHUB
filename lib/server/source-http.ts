import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { Readable } from "node:stream";
import { createGunzip, createInflate, createBrotliDecompress } from "node:zlib";
import { assertSourceHost, AppError } from "./security";
// Validate and pin the DNS result for this connection; redirects are handled by the caller.
export async function fetchSource(
  input: URL,
  init: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  } = {},
) {
  const url = new URL(input);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw new AppError(
      400,
      "Địa chỉ nguồn phải là HTTP(S), không chứa tài khoản trong URL.",
    );
  const target = await assertSourceHost(url.hostname);
  if (url.protocol === "http:" && !target.allowHttp)
    throw new AppError(400, "Nguồn công khai cần sử dụng HTTPS.");
  return new Promise<Response>((resolve, reject) => {
    const req = (url.protocol === "https:" ? httpsRequest : httpRequest)(
      url,
      {
        method: init.method || "GET",
        headers: { "Accept-Encoding": "gzip, deflate, br", ...init.headers },
        signal: init.signal,
        lookup: ((_host: unknown, options: any, callback: any) => {
          const addresses = options?.family
            ? target.addresses.filter((v) => v.family === options.family)
            : target.addresses;
          if (!addresses.length) {
            callback(new Error("No compatible address"));
            return;
          }
          if (options?.all) callback(null, addresses);
          else callback(null, addresses[0].address, addresses[0].family);
        }) as any,
      },
      (res) => {
        const headers = new Headers();
        for (let i = 0; i < res.rawHeaders.length; i += 2)
          headers.append(res.rawHeaders[i], res.rawHeaders[i + 1]);
        const encoding = headers.get("content-encoding");
        let stream: Readable = res;
        const decoder =
          encoding === "gzip"
            ? createGunzip()
            : encoding === "deflate"
              ? createInflate()
              : encoding === "br"
                ? createBrotliDecompress()
                : null;
        if (decoder) {
          res.on("error", (e) => decoder.destroy(e));
          res.pipe(decoder);
          stream = decoder;
          headers.delete("content-encoding");
          headers.delete("content-length");
        }
        const status = res.statusCode || 502;
        resolve(
          new Response(
            [204, 205, 304].includes(status)
              ? null
              : (Readable.toWeb(stream) as ReadableStream<Uint8Array>),
            { status, headers },
          ),
        );
      },
    );
    req.on("error", reject);
    if (init.body) req.write(init.body);
    req.end();
  });
}
