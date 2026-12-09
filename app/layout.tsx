import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
const font = localFont({
  src: [
    { path: "../public/fonts/BeVietnamPro-400.ttf", weight: "400" },
    { path: "../public/fonts/BeVietnamPro-500.ttf", weight: "500" },
    { path: "../public/fonts/BeVietnamPro-600.ttf", weight: "600" },
    { path: "../public/fonts/BeVietnamPro-700.ttf", weight: "700" },
  ],
  variable: "--font-body",
  display: "swap",
});
export const metadata: Metadata = {
  title: "UNIHUB · eOffice Connection Proof",
  description: "Không gian kiểm chứng kết nối dữ liệu sinh viên eOffice.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={font.variable}>
      <body>{children}</body>
    </html>
  );
}
