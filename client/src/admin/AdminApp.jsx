import HomepageBuilder from "./HomepageBuilder";
import MediaLibrary from "./MediaLibrary";
import ReviewManager from "./ReviewManager";
import CouponManager from "./CouponManager";
import SalesAnalytics from "./SalesAnalytics";
import CustomerManager from "./CustomerManager";
import InventoryManager from "./InventoryManager";
import OrderManager from "./OrderManager";
import BannerManager from "./BannerManager";
import WebsiteSettings from "./WebsiteSettings";
import { useEffect, useState } from "react";

import {
  ShoppingBag,
  LayoutDashboard,
  Package,
  Layers,
  Tag,
  Warehouse,
  ShoppingCart,
  Users,
  Image,
  PanelsTopLeft,
  TicketPercent,
  Star,
  Palette,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X
} from "lucide-react";

import AdminLogin from "./AdminLogin";
import Dashboard from "./Dashboard";
import CatalogManager from "./CatalogManager";

import {
  adminSession,
  adminLogout
} from "../services/admin";

import "../styles/admin.css";

const menu = [
  ["Dashboard","",LayoutDashboard],
  ["Sales Analytics","analytics",LayoutDashboard],
  ["Products","products",Package],
  ["Categories","categories",Layers],
  ["Brands","brands",Tag],
  ["Inventory","inventory",Warehouse],
  ["Orders","orders",ShoppingCart],
  ["Customers","customers",Users],
  ["Banners","banners",Image],
  ["Homepage Builder","homepage",PanelsTopLeft],
  ["Coupons & Offers","offers",TicketPercent],
  ["Reviews","reviews",Star],
  ["Media Library","media",Image],
  ["Branding","branding",Palette],
  ["Marketing & Tracking","marketing",TicketPercent],
  ["Settings","settings",Settings]
];

function currentPage() {
  const path = window.location.pathname
    .split("/")
    .filter(Boolean);

  return path[1] || "";
}

export default function AdminApp() {

  const [user,setUser] = useState(null);
  const [checking,setChecking] = useState(true);
  const [page,setPage] = useState(currentPage);
  const [sidebar,setSidebar] = useState(false);
  const [error,setError] = useState("");

  function navigate(path, replace = false) {

    const url = path
      ? `/admin/${path}`
      : "/admin";

    window.history[
      replace ? "replaceState" : "pushState"
    ]({}, "", url);

    setPage(path);
    setSidebar(false);
    window.scrollTo(0,0);
  }

  useEffect(() => {

    let active = true;

    adminSession()
      .then(account => {
        if (!active) return;

        setUser(account);

        if (currentPage() === "login") {
          navigate("",true);
        }
      })
      .catch(err => {
        if (!active) return;

        if ([401,403].includes(err.response?.status)) {
          navigate("login",true);
        } else {
          setError("Unable to verify admin session.");
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    function sync() {
      setPage(currentPage());
    }

    window.addEventListener("popstate",sync);

    return () => {
      active = false;
      window.removeEventListener("popstate",sync);
    };

  },[]);

  async function logout() {

    try {
      await adminLogout();
      setUser(null);
      navigate("login",true);
    } catch {
      setError("Logout failed. Please try again.");
    }
  }

  if (checking) {
    return (
      <div className="nm-auth-loading">
        Checking admin session...
      </div>
    );
  }

  if (!user) {
    return (
      <AdminLogin
        onLogin={account => {
          setUser(account);
          setError("");
          navigate("",true);
        }}
      />
    );
  }

  const selected = menu.find(item => item[1] === page);
  const title = selected?.[0] || "Admin Workspace";

  return (
    <div className="nm-admin">

      {sidebar && (
        <div
          className="nm-sidebar-overlay"
          onClick={() => setSidebar(false)}
        />
      )}

      <aside className={
        `nm-sidebar ${sidebar ? "nm-sidebar-open" : ""}`
      }>

        <div className="nm-sidebar-brand">

          <ShoppingBag size={34}/>

          <div>
            <strong>Nuurmart</strong>
            <small>ADMIN WORKSPACE</small>
          </div>

          <button
            className="nm-mobile-close"
            onClick={() => setSidebar(false)}
            aria-label="Close menu"
          >
            <X size={22}/>
          </button>

        </div>

        <div className="nm-menu-label">
          STORE MANAGEMENT
        </div>

        <nav className="nm-sidebar-menu">

          {menu.map(([label,path,Icon]) => (
            <button
              key={label}
              className={page === path ? "active" : ""}
              onClick={() => navigate(path)}
            >
              <Icon size={19}/>
              <span>{label}</span>
            </button>
          ))}

        </nav>

        <div className="nm-sidebar-bottom">

          <a href="/">
            <ExternalLink size={18}/>
            View Store
          </a>

          <button onClick={logout}>
            <LogOut size={18}/>
            Logout
          </button>

        </div>

      </aside>

      <div className="nm-admin-main">

        <header className="nm-admin-header">

          <div className="nm-header-left">

            <button
              className="nm-mobile-toggle"
              onClick={() => setSidebar(true)}
              aria-label="Open menu"
            >
              <Menu size={24}/>
            </button>

            <strong>{title}</strong>

          </div>

          <div className="nm-admin-profile">

            <div>
              <strong>{user.name}</strong>
              <small>
                {user.role === "superadmin"
                  ? "Super Admin"
                  : "Admin"
                }
              </small>
            </div>

            <span className="nm-avatar">
              {user.name?.charAt(0) || "A"}
            </span>

          </div>

        </header>

        <main className="nm-admin-content">

          {error && (
            <div className="nm-error">{error}</div>
          )}

          {!page || page === "login" ? (
            <Dashboard navigate={navigate}/>
          ) : ["products","categories","brands"].includes(page) ? (
            <CatalogManager key={page} resource={page}/>
           ) : page === "inventory" ? (
            <InventoryManager/>
          ) : page === "media" ? (
            <MediaLibrary/>
          ) : page === "homepage" ? (
            <HomepageBuilder/>
          ) : page === "reviews" ? (
            <ReviewManager/>
          ) : page === "offers" ? (
            <CouponManager/>
          ) : page === "analytics" ? (
            <SalesAnalytics/>
          ) : page === "customers" ? (
            <CustomerManager/>
          ) : page === "orders" ? (
            <OrderManager/>
          ) : page === "banners" ? (
            <BannerManager/>
          ) : ["branding","settings","marketing"].includes(page) ? (
            <WebsiteSettings
              key={page}
              initialTab={
                page === "marketing"
                  ? "marketing"
                  : page === "branding"
                    ? "branding"
                    : "contact"
              }
            />
          ) : (
            <section className="nm-panel">

              <div className="nm-page-heading">
                <div>
                  <h1>{title}</h1>
                  <p>Manage your store.</p>
                </div>
              </div>

              <div className="nm-empty">
                <Package size={45}/>
                <h3>{title}</h3>
                <p>
                  This module will be connected
                  in the next development phase.
                </p>
              </div>

            </section>
          )}

        </main>

      </div>

    </div>
  );
}
