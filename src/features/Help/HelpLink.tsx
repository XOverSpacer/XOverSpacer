import { Anchor, type AnchorProps } from "@mantine/core";
import type { MouseEvent, ReactNode } from "react";
import { Link, useLocation } from "wouter";

import type { HelpSectionId } from "./sectionIds";

type HelpLinkProps = { to: HelpSectionId; children: ReactNode } & Omit<
  AnchorProps,
  "href" | "component"
>;

// links to a section in the help page
export function HelpLink({ to, children, ...anchorProps }: HelpLinkProps) {
  const [location] = useLocation();

  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (location !== "/help") return;

    // allready on the help page --> just change the hash
    event.preventDefault();
    document.getElementById(to)?.scrollIntoView({ behavior: "instant" });
    window.history.pushState(null, "", `#${to}`);
  };

  return (
    <Anchor
      component={Link}
      href={`/help#${to}`}
      onClick={onClick}
      inherit={anchorProps.size === undefined}
      {...anchorProps}
    >
      {children}
    </Anchor>
  );
}
