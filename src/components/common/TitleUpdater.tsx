import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const routeTitles: Record<string, string> = {
  "/": "Curtains in Bangalore | Bangalore Curtains & Custom Blinds | Decor Drapes Instyle",
  "/products": "Blinds, Curtains, PVC & Motorised Solutions | Decor Drapes Instyle",
  "/catalogue": "Virtual Catalogue | Curtains in Bangalore | Decor Drapes Instyle",
  "/warranty": "Warranty Verification | Decor Drapes Instyle",
  "/terms": "Terms & Conditions | Decor Drapes Instyle",
  "/cart": "My Cart | Decor Drapes Instyle",
  "/about": "About Decor Drapes Instyle & Bangalore Curtains",
  "/contact": "Contact & Showroom Map | Curtains in Bangalore | Decor Drapes Instyle",
  "/estimate": "How Estimates Work | Decor Drapes Instyle",
  "/privacy": "Privacy Policy | Decor Drapes Instyle",
  "/our-work": "Our Work in Bangalore | Decor Drapes Instyle",
  "/profile": "My Profile & Estimates | Decor Drapes Instyle",
  "/admin": "Admin Dashboard | Decor Drapes Instyle",
  "/production": "Production Dashboard | Decor Drapes Instyle",
  "/auth/verified": "Account Verified | Decor Drapes Instyle",
  "/auth/reset-password": "Reset Password | Decor Drapes Instyle",
  "/payment": "Payment | Decor Drapes Instyle",
  "/login": "Client Login | Decor Drapes Instyle",
};

export default function TitleUpdater() {
  const location = useLocation();

  useEffect(() => {
    if (location.pathname.startsWith("/catalogue")) {
      return;
    }
    const newTitle =
      routeTitles[location.pathname] || "Decor Drapes Instyle | Curtains in Bangalore";
    document.title = newTitle;
  }, [location.pathname]);

  return null;
}
