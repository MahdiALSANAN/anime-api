import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Container } from "@/components/ui/primitives";
import { FavoritesLink, LanguageMenu, LocationButton, MainNav, MobileMenu, SearchBox, ThemeToggle } from "./header-client";
import { Logo } from "./logo";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/85 backdrop-blur-md">
      <Container className="flex h-16 items-center gap-3">
        <MobileMenu />
        <Logo />
        <div className="hidden md:block">
          <LocationButton />
        </div>
        <div className="mx-2 hidden flex-1 md:block lg:max-w-xs">
          <SearchBox />
        </div>
        <MainNav />
        <div className="ms-auto flex items-center gap-0.5">
          <Link href="/search" className="rounded-full p-2 text-muted hover:bg-surface-2 md:hidden" aria-label="البحث">
            <Icon name="Search" className="size-5" />
          </Link>
          <FavoritesLink />
          <LanguageMenu />
          <ThemeToggle />
        </div>
      </Container>
      <Container className="pb-2 md:hidden">
        <LocationButton compact />
      </Container>
    </header>
  );
}
