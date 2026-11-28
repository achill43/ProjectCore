"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavLinkProps {
  href: string;
  children: React.ReactNode;
  className?: string | ((state: { isActive: boolean }) => string);
  "aria-current"?: React.AriaAttributes["aria-current"];
}

// Stand-in for react-router's NavLink: marks the link with the global
// `.active` class when it points at the current route. "/" matches only
// itself; other links also match their nested routes.
const NavLink: React.FC<NavLinkProps> = ({ href, className, children, ...rest }) => {
  const pathname = usePathname();
  const isActive =
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  const resolvedClassName =
    typeof className === "function"
      ? className({ isActive })
      : [className, isActive ? "active" : ""].filter(Boolean).join(" ");

  return (
    <Link href={href} className={resolvedClassName} {...rest}>
      {children}
    </Link>
  );
};

export default NavLink;
