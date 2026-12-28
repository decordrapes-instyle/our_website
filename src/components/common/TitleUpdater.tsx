import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const SITE_ORIGIN = "https://www.decordrapesinstyle.com";

const routeMeta: Record<string, { title: string; description?: string; image?: string }> = {
  "/": {
    title: "Curtains, Monsoon Blinds, Zip Screens & Zebra Blinds in Bangalore | Decor Drapes Instyle",
    description:
      "Custom monsoon blinds, balcony zip screens, outdoor PVC blinds, zebra & roller blinds, curtains, mosquito mesh, and motorised tracks in Bangalore by Decor Drapes Instyle.",
    image: "/assets/image/og-image.png",
  },
  "/products": {
    title: "Offerings | Curtains, Blinds, Mesh & Automation | Decor Drapes Instyle",
    description:
      "Custom curtains, zebra & roller blinds, PVC & wooden Venetians, monsoon blinds, zip screens, mosquito mesh, and motorised tracks in Bengaluru.",
    image: "/assets/og/products.png",
  },
  "/catalogue": {
    title: "Catalogue | Curtains in Bangalore | Decor Drapes Instyle",
    image: "/assets/og/catalogue.png",
  },
  "/warranty": {
    title: "Warranty Verification | Decor Drapes Instyle",
    description:
      "Verify official product and motor warranty coverage for your Decor Drapes Instyle blinds, curtains, and hardware installations.",
    image: "/assets/og/warranty.png",
  },
  "/terms": {
    title: "Terms & Conditions | Decor Drapes Instyle",
    image: "/assets/og/terms.png",
  },
  "/about": {
    title: "About Decor Drapes Instyle & Bangalore Curtains | Mission Road, Bengaluru",
    description:
      "Learn about Decor Drapes Instyle in Bengaluru: crafting custom curtains, monsoon blinds, zebra shades, mosquito mesh, and motorised window automation.",
    image: "/assets/og/about.png",
  },
  "/contact": {
    title: "Contact & Showroom Map | Mission Road, Bangalore | Decor Drapes Instyle",
    description:
      "Visit our Mission Road showroom in Bengaluru or book a free home measurement visit for curtains, monsoon blinds, zip screens, and window blinds.",
    image: "/assets/og/contact.png",
  },
  "/privacy": {
    title: "Privacy Policy | Decor Drapes Instyle",
    image: "/assets/og/privacy.png",
  },
  "/our-work": {
    title: "Completed Curtain & Blind Installations in Bangalore | Decor Drapes Instyle",
    description:
      "Browse real residential and commercial installations across Bengaluru: balcony monsoon blinds, zebra blinds, sheer curtains, and motorised tracks.",
    image: "/assets/og/our-work.png",
  },
  "/profile": {
    title: "Portal Home | Decor Drapes Instyle",
    image: "/assets/image/og-image.png",
  },
  "/profile/pricelist": {
    title: "Pricelist | Decor Drapes Instyle Portal",
    image: "/assets/image/og-image.png",
  },
  "/profile/quotations": {
    title: "Quotations | Decor Drapes Instyle Portal",
    image: "/assets/image/og-image.png",
  },
  "/profile/proposals": {
    title: "Proposals | Decor Drapes Instyle Portal",
    image: "/assets/image/og-image.png",
  },
  "/profile/warranty": {
    title: "Warranty Certificates | Decor Drapes Instyle Portal",
    image: "/assets/og/warranty.png",
  },
  "/profile/account": {
    title: "Account Details | Decor Drapes Instyle Portal",
    image: "/assets/image/og-image.png",
  },
  "/profile/setting": {
    title: "Settings & Forwarding | Decor Drapes Instyle Portal",
    image: "/assets/image/og-image.png",
  },
  "/auth/verified": {
    title: "Account Verified | Decor Drapes Instyle",
  },
  "/auth/reset-password": {
    title: "Reset Password | Decor Drapes Instyle",
  },
  "/login": {
    title: "Client Login | Decor Drapes Instyle",
  },
};

function setMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

export default function TitleUpdater() {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname.startsWith("/catalogue")) {
      return;
    }

    const cleanPath = location.pathname.replace(/\/+$/, "") || "/";
    const meta =
      routeMeta[cleanPath] ||
      (cleanPath.startsWith("/profile/quotations")
        ? routeMeta["/profile/quotations"]
        : cleanPath.startsWith("/profile/proposals")
        ? routeMeta["/profile/proposals"]
        : cleanPath.startsWith("/profile/pricelist")
        ? routeMeta["/profile/pricelist"]
        : cleanPath.startsWith("/profile/warranty")
        ? routeMeta["/profile/warranty"]
        : cleanPath.startsWith("/profile/account")
        ? routeMeta["/profile/account"]
        : cleanPath.startsWith("/profile/setting")
        ? routeMeta["/profile/setting"]
        : cleanPath.startsWith("/profile")
        ? routeMeta["/profile"]
        : undefined);

    const newTitle = meta?.title || "Decor Drapes Instyle | Curtains in Bangalore";
    document.title = newTitle;

    const canonicalUrl = `${SITE_ORIGIN}${cleanPath === "/" ? "/" : cleanPath}`;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalUrl);

    setMeta("name", "title", newTitle);
    setMeta("property", "og:title", newTitle);
    setMeta("property", "og:url", canonicalUrl);
    setMeta("name", "twitter:title", newTitle);
    setMeta("name", "twitter:url", canonicalUrl);

    if (meta?.description) {
      setMeta("name", "description", meta.description);
      setMeta("property", "og:description", meta.description);
      setMeta("name", "twitter:description", meta.description);
    }

    const ogImg = `${SITE_ORIGIN}${meta?.image || "/assets/image/og-image.png"}`;
    setMeta("property", "og:image", ogImg);
    setMeta("property", "og:image:secure_url", ogImg);
    setMeta("name", "twitter:image", ogImg);
  }, [location.pathname]);

  return null;
}
