"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Database,
  Upload,
  Layers,
  FileOutput,
  Settings,
  ClipboardCheck,
  FolderOpen,
  BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";

const navigation = [
  {
    name: "ダッシュボード",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    name: "スキーマ管理",
    href: "/schemas",
    icon: FileText,
  },
  {
    name: "マスタ管理",
    href: "/masters",
    icon: Database,
  },
  {
    name: "ドキュメント",
    href: "/documents",
    icon: FolderOpen,
  },
  {
    name: "抽出",
    href: "/extract",
    icon: Upload,
  },
  {
    name: "バッチ",
    href: "/batch",
    icon: Layers,
  },
  {
    name: "抽出結果",
    href: "/results",
    icon: ClipboardCheck,
  },
  {
    name: "エクスポート",
    href: "/export",
    icon: FileOutput,
  },
  {
    name: "Few-shot",
    href: "/few-shot",
    icon: BookOpen,
  },
  {
    name: "設定",
    href: "/settings",
    icon: Settings,
  },
];

interface SidebarProps {
  open?: boolean;
  onClose?: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/80 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r bg-sidebar text-sidebar-foreground transition-transform lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo */}
        <div className="flex h-14 items-center border-b px-4">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold"
            onClick={onClose}
          >
            <FileText className="h-5 w-5" />
            <span>VLM Extractor</span>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 px-2 py-4">
          {navigation.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.name}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t px-4 py-3">
          <p className="text-xs text-sidebar-foreground/50">
            VLM Extractor v0.1.0
          </p>
        </div>
      </aside>
    </>
  );
}
