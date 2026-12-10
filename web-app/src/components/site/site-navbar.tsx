"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { BookOpen, ChevronRight, Code2, Menu, Settings2, X } from 'lucide-react';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu';
import { cn } from '@/lib/utils';

const groups = [
  {
    label: 'Getting started',
    icon: Settings2,
    links: [
      { href: '/setup', label: 'Setup and authentication', description: 'Register an app and configure trusted server credentials.' },
      { href: '/self-hosting', label: 'Self-hosting', description: 'Import OpenStreetMap data for local geocoding.' },
      { href: '/rate-limiting', label: 'Rate limits', description: 'Review quotas, override headers, and deployment behavior.' },
    ],
  },
  {
    label: 'API guides',
    icon: BookOpen,
    links: [
      { href: '/address', label: 'Address API', description: 'Browse countries and administrative areas.' },
      { href: '/geocoding', label: 'Geocoding API', description: 'Search addresses, places, and coordinates.' },
      { href: '/distance', label: 'Distance API', description: 'Calculate distances and find nearby coordinates.' },
      { href: '/geofencing', label: 'Geofencing API', description: 'Check points against bounding boxes and polygon zones.' },
      { href: '/maps', label: 'Maps API', description: 'Review map style providers and tile endpoints.' },
    ],
  },
  {
    label: 'React examples',
    icon: Code2,
    links: [
      { href: '/picker', label: 'Address picker', description: 'Copy and customize a cascading address picker.' },
      { href: '/map-viewer', label: 'Map viewer', description: 'Copy and customize an OpenStreetMap viewer.' },
    ],
  },
];

function GroupedNavigation({ orientation, onNavigate }: { orientation: 'horizontal' | 'vertical'; onNavigate?: () => void }) {
  const pathname = usePathname();
  const mobile = orientation === 'vertical';

  return <NavigationMenu
    orientation={orientation}
    viewport={false}
    className={cn(
      'max-w-none flex-none',
      mobile ? 'w-full justify-start' : 'w-auto',
    )}
  >
    <NavigationMenuList className={cn(
      'gap-1',
      mobile ? 'w-full flex-col items-stretch' : 'items-center',
    )}>
      {groups.map((group) => {
        const Icon = group.icon;
        const groupActive = group.links.some((link) => pathname === link.href);
        return <NavigationMenuItem key={group.label} className={cn(mobile && 'w-full')}>
          <NavigationMenuTrigger className={cn(
            'h-10 gap-2 px-3',
            groupActive && 'bg-accent text-foreground',
            mobile && 'w-full justify-between bg-transparent',
          )}>
            <span className="inline-flex items-center gap-2"><Icon className="size-4" aria-hidden="true" />{group.label}</span>
          </NavigationMenuTrigger>
          <NavigationMenuContent className={cn(
            'p-2',
            mobile && 'static top-auto left-auto w-full translate-x-0 translate-y-0 rounded-none border-0 bg-transparent p-0 shadow-none md:static',
          )}>
            <ul className={cn('grid gap-1', mobile ? 'w-full' : 'w-[min(22rem,calc(100vw-2rem))]')}>
              {group.links.map((link) => <li key={link.href}>
                <NavigationMenuLink asChild active={pathname === link.href}>
                  <Link
                    href={link.href}
                    aria-current={pathname === link.href ? 'page' : undefined}
                    onClick={onNavigate}
                    className="group/link flex-row items-start gap-3 rounded-lg px-3 py-3"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{link.label}</span>
                      <span className="mt-1 block text-xs leading-5 text-muted-foreground">{link.description}</span>
                    </span>
                    <ChevronRight className="mt-0.5 size-4 shrink-0 opacity-50 transition-transform group-hover/link:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </NavigationMenuLink>
              </li>)}
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>;
      })}
    </NavigationMenuList>
  </NavigationMenu>;
}

export function SiteNavbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => setMobileOpen(false), [pathname]);

  return <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
    <div className="mx-auto flex min-h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
      <Link href="/" className="flex min-w-0 items-center gap-2 rounded-sm font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Image src="/logo.svg" alt="" width={36} height={36} priority className="size-9 shrink-0 object-contain" />
        <span className="truncate">Geo Engine <span className="font-normal text-muted-foreground">Docs</span></span>
      </Link>

      <div className="hidden md:block">
        <GroupedNavigation orientation="horizontal" />
      </div>

      <button
        type="button"
        className="grid size-10 shrink-0 place-items-center rounded-md text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={mobileOpen}
        aria-controls="mobile-navigation"
        onClick={() => setMobileOpen((open) => !open)}
      >
        {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
    </div>

    {mobileOpen && <div id="mobile-navigation" className="border-t px-4 py-3 md:hidden sm:px-6">
      <GroupedNavigation orientation="vertical" onNavigate={() => setMobileOpen(false)} />
    </div>}
  </header>;
}
