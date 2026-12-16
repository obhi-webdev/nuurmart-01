import { useState } from "react";

import {
  ShoppingBag,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck
} from "lucide-react";

import { adminLogin } from "../services/admin";

export default function AdminLogin({ onLogin }) {

  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [show,setShow] = useState(false);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");

  async function submit(event) {

    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {

      const user = await adminLogin(
        email.trim(),
        password
      );

      setPassword("");
      onLogin(user);

    } catch (err) {

      setError(
        err.response?.data?.message ||
        "Unable to connect to the server."
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="nm-login-page">

      <div className="nm-login-card">

        <div className="nm-login-brand">
          <ShoppingBag size={42}/>
          <span>Nuurmart</span>
        </div>

        <div className="nm-login-heading">
          <h1>Welcome back</h1>
          <p>Sign in to your admin workspace.</p>
        </div>

        <form onSubmit={submit}>

          <label htmlFor="admin-email">
            Email address
          </label>

          <div className="nm-login-input">

            <Mail size={19}/>

            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              placeholder="Enter your email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />

          </div>

          <label htmlFor="admin-password">
            Password
          </label>

          <div className="nm-login-input">

            <LockKeyhole size={19}/>

            <input
              id="admin-password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />

            <button
              type="button"
              onClick={() => setShow(v => !v)}
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show
                ? <EyeOff size={19}/>
                : <Eye size={19}/>
              }
            </button>

          </div>

          {error && (
            <div className="nm-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="nm-login-submit"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
            <ArrowRight size={19}/>
          </button>

        </form>

        <div className="nm-login-security">
          <ShieldCheck size={16}/>
          Secure Admin Access
        </div>

        <a className="nm-back-store" href="/">
          Back to website
        </a>

      </div>

      <p className="nm-login-copyright">
        © {new Date().getFullYear()} Nuurmart
      </p>

    </div>
  );
}
