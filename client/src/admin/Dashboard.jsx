import { useEffect, useState } from "react";

import {
  Package,
  Layers,
  Tag,
  Users,
  ShoppingCart,
  Wallet,
  AlertTriangle,
  RefreshCw,
  Plus,
  Image,
  Settings
} from "lucide-react";

import { getDashboard } from "../services/admin";

export default function Dashboard({ navigate }) {

  const [stats,setStats] = useState(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");

  async function load() {

    setLoading(true);
    setError("");

    try {
      setStats(await getDashboard());
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load dashboard"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  },[]);

  const cards = [
    {
      title:"Total Products",
      value:stats?.products,
      icon:Package,
      color:"orange"
    },
    {
      title:"Categories",
      value:stats?.categories,
      icon:Layers,
      color:"blue"
    },
    {
      title:"Brands",
      value:stats?.brands,
      icon:Tag,
      color:"purple"
    },
    {
      title:"Customers",
      value:stats?.customers,
      icon:Users,
      color:"green"
    },
    {
      title:"Low Stock Products",
      value:stats?.lowStock,
      icon:AlertTriangle,
      color:"orange"
    },
    {
      title:"Total Orders",
      value:stats?.orders,
      icon:ShoppingCart,
      color:"blue"
    },
    {
      title:"Total Revenue",
      value:stats?.revenue == null
        ? null
        : "৳" + stats.revenue.toLocaleString(),
      icon:Wallet,
      color:"green"
    }
  ];

  return (
    <div className="nm-dashboard">

      <div className="nm-page-heading">

        <div>
          <h1>Store Overview</h1>
          <p>Welcome to your Nuurmart workspace.</p>
        </div>

        <button
          className="nm-secondary-button"
          onClick={load}
          disabled={loading}
        >
          <RefreshCw size={16}/>
          Refresh
        </button>

      </div>

      {error && (
        <div className="nm-error">
          {error}
        </div>
      )}

      <div className="nm-stat-grid">

        {cards.map(card => {

          const Icon = card.icon;

          return (
            <article className="nm-stat-card" key={card.title}>

              <div className={`nm-stat-icon ${card.color}`}>
                <Icon size={23}/>
              </div>

              <p>{card.title}</p>

              <h2>
                {loading ? "..." : card.value ?? "—"}
              </h2>

            </article>
          );

        })}

        <article className="nm-stat-card">

          <div className="nm-stat-icon green">
            <Package size={23}/>
          </div>

          <p>Dashboard API</p>

          <h2 className="nm-connection-status">
            {loading
              ? "Checking..."
              : error
                ? "Unavailable"
                : "Connected"
            }
          </h2>

        </article>

      </div>

      <section className="nm-panel">

        <h2>Quick Actions</h2>

        <div className="nm-quick-grid">

          {[
            ["Add Product","products",Plus],
            ["Add Category","categories",Layers],
            ["Upload Banner","banners",Image],
            ["Store Settings","settings",Settings]
          ].map(([label,path,Icon]) => (
            <button
              key={path}
              onClick={() => navigate(path)}
            >
              <Icon size={24}/>
              <span>{label}</span>
            </button>
          ))}

        </div>

      </section>

      <section className="nm-panel">
        <h2>Recent Orders</h2>

        <div className="nm-empty">
          <ShoppingCart size={40}/>
          <h3>Order management</h3>
          <p>
            Order statistics will appear after
            the order system is connected.
          </p>
        </div>

      </section>

    </div>
  );
}
