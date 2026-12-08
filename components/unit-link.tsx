"use client";
import NextLink from "next/link";
import { useParams, useRouter as useNextRouter } from "next/navigation";
import { useWorkspace } from "./workspace-provider";
import type { ComponentProps } from "react";
export function unitPath(slug: string | undefined, path: string) {
  return slug &&
    (path === "/students" ||
      path.startsWith("/students/") ||
      path.startsWith("/students?") ||
      path === "/sources" ||
      path === "/settings")
    ? `/${encodeURIComponent(slug)}${path}`
    : path;
}
export default function UnitLink(props: ComponentProps<typeof NextLink>) {
  const { unit } = useParams<{ unit?: string }>();
  const { canExport } = useWorkspace();
  if (
    typeof props.href === "string" &&
    props.href.startsWith("/students/export") &&
    !canExport
  )
    return (
      <span
        className={`${props.className || ""} denied-action`}
        title="Chưa được cấp quyền xuất dữ liệu"
        aria-disabled="true"
      >
        {props.children}
      </span>
    );
  return (
    <NextLink
      {...props}
      href={
        typeof props.href === "string" ? unitPath(unit, props.href) : props.href
      }
    />
  );
}
export function useRouter() {
  const router = useNextRouter();
  const { unit } = useParams<{ unit?: string }>();
  return {
    ...router,
    push: (path: string) => router.push(unitPath(unit, path)),
    replace: (path: string) => router.replace(unitPath(unit, path)),
  };
}
