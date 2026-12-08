import type { Metadata } from "next";
import { WorkspaceProvider } from "@/components/workspace-provider";
import { Shell } from "@/components/shell";
import { PortalProvider } from "@/components/portal-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "UNIHUB · Cổng dữ liệu & báo cáo",
    template: "%s · UNIHUB",
  },
  description:
    "Dashboard và phân hệ Sinh viên — Secure Access & Multi-Institution Live Data V1.1.2",
  robots: { index: false, follow: false },
  icons: { icon: "/icon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <PortalProvider>
          <WorkspaceProvider>
            <Shell>{children}</Shell>
          </WorkspaceProvider>
        </PortalProvider>
      </body>
    </html>
  );
}
