"use client"

import * as React from "react"

import { Settings2Icon, ShoppingBagIcon, PanelsTopLeftIcon } from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import { SidebarBrand } from "@/components/sidebar-brand"
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail } from "@/components/ui/sidebar"

const data = {
  navMain: [
    {
      title: "Public Page",
      url: "#",
      icon: (
        <PanelsTopLeftIcon />
      ),
      isActive: true,
      items: [
        {
          title: "Hero Sections",
          url: "/admin/hero-sections",
        },
        {
          title: "Featured Collections",
          url: "/admin/featured-collections",
        },
        {
          title: "Products",
          url: "/admin/products",
        },
      ],
    },
    {
      title: "Orders",
      url: "#",
      icon: (
        <ShoppingBagIcon />
      ),
      isActive: true,
      items: [
        {
          title: "All Orders",
          url: "/admin/orders",
        },
        {
          title: "Pending Orders",
          url: "/admin/orders/pending",
        },
        {
          title: "Completed Orders",
          url: "/admin/orders/completed",
        },
      ],
    },
    // {
    //   title: "Documentation",
    //   url: "#",
    //   icon: (
    //     <BookOpenIcon />
    //   ),
    //   items: [
    //     {
    //       title: "Introduction",
    //       url: "#",
    //     },
    //     {
    //       title: "Get Started",
    //       url: "#",
    //     },
    //     {
    //       title: "Tutorials",
    //       url: "#",
    //     },
    //     {
    //       title: "Changelog",
    //       url: "#",
    //     },
    //   ],
    // },
    {
      title: "Settings",
      url: "#",
      icon: (
        <Settings2Icon />
      ),
      isActive: true,
      items: [
        {
          title: "Mockups",
          url: "/admin/mockups",
        },
      ],
    },
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarBrand />
      </SidebarHeader>

      <SidebarContent>
        <NavMain items={data.navMain} />
      </SidebarContent>

      <SidebarFooter>
        <NavUser />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
