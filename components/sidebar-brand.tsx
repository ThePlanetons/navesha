"use client"

import Image from "next/image"
import Link from "next/link"

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

export function SidebarBrand() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton size="lg" asChild>
          <Link href="/admin">
            <div className="flex aspect-square size-8 items-center justify-center overflow-hidden rounded-lg border bg-white">
              <Image
                src="/logo/navesha_logo_transparent.png"
                alt="Navesha"
                width={32}
                height={32}
                className="size-7 object-contain"
              />
            </div>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-semibold">Navesha</span>
              <span className="truncate text-xs text-muted-foreground">Admin</span>
            </div>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
