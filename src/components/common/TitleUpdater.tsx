import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const SITE_ORIGIN = "https://www.decordrapesinstyle.com";

const routeMeta: Record<string, { title: string; description?: string }> = {
  "/": {
    title: "Curtains, Monsoon Blinds, Zip Screens & Zebra Blinds in Bangalore | Decor Drapes Instyle",
    description:
      "Custom monsoon blinds, balcony zip screens, outdoor PVC blinds, zebra & roller blinds, curtains, mosquito mesh, and motorised tracks in Bangalore by Decor Drapes Instyle.",
  },
  "/products": {
    title: "Monsoon Blinds, Zebra Blinds, Curtains & Mosquito Mesh | Decor Drapes Instyle",
    description:
      "Explore custom monsoon blinds for balconies, zip screens, zebra blinds, roller blinds, PVC strip curtains, wooden blinds, pleated mosquito mesh, and motorised tracks in Bangalore.",
  },
  "/catalogue": {
    title: "Virtual Catalogue | Curtains in Bangalore | Decor Drapes Instyle",
  },
  "/warranty": {
    title: "Warranty Verification | Decor Drapes Instyle",
    description:
      "Verify official product and motor warranty coverage for your Decor Drapes Instyle blinds, curtains, and hardware installations.",
  },
  "/terms": {
    title: "Terms & Conditions | Decor Drapes Instyle",
  },
  "/about": {
    title: "About Decor Drapes Instyle & Bangalore Curtains | Mission Road, Bengaluru",
    description:
      "Learn about Decor Drapes Instyle in Bengaluru — crafting custom curtains, monsoon blinds, zebra shades, mosquito mesh, and motorised window automation.",
  },
  "/contact": {
    title: "Contact & Showroom Map | Mission Road, Bangalore | Decor Drapes Instyle",
    description:
      "Visit our Mission Road showroom in Bengaluru or book a free home measurement visit for curtains, monsoon blinds, zip screens, and window blinds.",
  },
  "/estimate": {
    title: "Free Measurement & Cost Estimate Guide | Decor Drapes Instyle Bangalore",
    description:
      "See how transparent window measurements, fabric selection, and custom blind pricing work with Decor Drapes Instyle in Bengaluru.",
  },
  "/privacy": {
    title: "Privacy Policy | Decor Drapes Instyle",
  },
  "/our-work": {
    title: "Completed Curtain & Blind Installations in Bangalore | Decor Drapes Instyle",
    description:
      "Browse real residential and commercial installations across Bengaluru — balcony monsoon blinds, zebra blinds, sheer curtains, and motorised tracks.",
  },
  "/profile": {
    title: "My Profile & Estimates | Decor Drapes Instyle",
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

export default function TitleUpdater() {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname.startsWith("/catalogue")) {
      return;
    }

    const cleanPath = location.pathname.replace(/\/+$/, "") || "/";
    const meta = routeMeta[cleanPath];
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

    if (meta?.description) {
      const desc = document.querySelector('meta[name="description"]');
      if (desc) desc.setAttribute("content", meta.description);
    }
  }, [location.pathname]);

  return null;
}
