import { useEffect, useState } from "react";

import { adminApi } from "../../services/admin";

import {
  ShieldCheck,
  Server,
  Save,
  Send,
  Eye,
  EyeOff
} from "lucide-react";

import "../../styles/meta-capi.css";

const initial = {
  enabled: false,
  accessToken: "",
  testEventCode: "",
  tokenConfigured: false,
  pixelId: ""
};

export default function MetaCapiSettings({
  pixelId,
  pixelEnabled
}) {

  const [form, setForm] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function update(key, value) {
    setForm(old => ({
      ...old,
      [key]: value
    }));

    setMessage("");
    setError("");
  }

  useEffect(() => {
    let active = true;

    adminApi.get("/marketing/meta")
      .then(({ data }) => {
        if (active) {
          setForm({
            ...initial,
            ...data.config
          });
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setError("Unable to load CAPI settings. Super Admin access is required.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function save() {

    if (busy || !loaded) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {

      const { data } = await adminApi.put(
        "/marketing/meta",
        {
          pixelId: String(pixelId || "").trim(),
          pixelEnabled: Boolean(pixelEnabled),
          enabled: form.enabled,
          accessToken: form.accessToken.trim(),
          testEventCode: form.testEventCode.trim()
        }
      );

      setForm({
        ...initial,
        ...data.config
      });

      setShowToken(false);
      setMessage("Pixel and CAPI settings saved securely.");

    } catch (err) {

      setError(
        err.response?.data?.message ||
        "Unable to save marketing settings."
      );

    } finally {
      setBusy(false);
    }
  }

  async function testEvent() {

    if (busy || !loaded) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {

      const { data } = await adminApi.post(
        "/marketing/meta/test"
      );

      if (data.success) {
        setMessage(
          `Test event accepted. Events received: ${data.eventsReceived}. Check Meta Test Events.`
        );
      }

    } catch (err) {

      const result = err.response?.data;

      setError(
        (result?.message ||
          "Test event failed.") +
        (result?.errorCode
          ? ` Meta error: ${result.errorCode}`
          : "")
      );

    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p>Loading CAPI settings...</p>;
  }

  return (
    <div
      className="nm-capi"
      onKeyDown={event => {
        if (event.key === "Enter" &&
            event.target.tagName === "INPUT") {
          event.preventDefault();
        }
      }}
    >

      <div className="nm-capi-header">
        <Server size={24}/>

        <div>
          <h2>Conversions API</h2>
          <p>Meta Server-Side Tracking</p>
        </div>

        <span className={
          form.tokenConfigured
            ? "nm-capi-status ready"
            : "nm-capi-status"
        }>
          {form.tokenConfigured
            ? "Token configured"
            : "Not configured"}
        </span>
      </div>

      <label className="ws-toggle">
        <div>
          <strong>Enable Conversions API</strong>
          <p>Enable consenting storefront events through the server.</p>
        </div>

        <input
          type="checkbox"
          checked={form.enabled}
          disabled={!loaded || busy}
          onChange={e =>
            update("enabled", e.target.checked)
          }
        />
      </label>

      <label className="ws-field">
        <span>Conversions API Access Token</span>

        <div className="nm-capi-token">
          <input
            type={showToken ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            placeholder={form.tokenConfigured
              ? "Token saved — enter only to replace"
              : "Enter CAPI Access Token"}
            value={form.accessToken}
            onChange={e =>
              update("accessToken", e.target.value)
            }
          />

          <button
            type="button"
            aria-label={showToken
              ? "Hide token"
              : "Show token"}
            onClick={() =>
              setShowToken(old => !old)
            }
          >
            {showToken
              ? <EyeOff size={18}/>
              : <Eye size={18}/>}
          </button>
        </div>
      </label>

      <label className="ws-field">
        <span>Test Event Code</span>

        <input
          type="text"
          placeholder="TEST12345"
          autoComplete="off"
          value={form.testEventCode}
          maxLength={100}
          onChange={e =>
            update("testEventCode", e.target.value)
          }
        />
      </label>

      <div className="nm-capi-security">
        <ShieldCheck size={18}/>

        <span>
          Access tokens are encrypted and never
          returned by the public API.
        </span>
      </div>

      <p>
        Enter your Pixel ID above. Save all marketing
        settings together before sending a test PageView.
        Live production storefront events use the same Browser and Server Event ID.
      </p>

      {message && (
        <div className="ws-success" role="status">
          {message}
        </div>
      )}

      {error && (
        <div className="ws-error" role="alert">
          {error}
        </div>
      )}

      <div className="nm-capi-actions">

        <button
          type="button"
          disabled={busy || !loaded}
          onClick={save}
        >
          <Save size={17}/>
          Save Pixel & CAPI Settings
        </button>

        <button
          type="button"
          disabled={busy || !loaded || !form.tokenConfigured}
          onClick={testEvent}
        >
          <Send size={17}/>
          Send Test Event
        </button>

      </div>
    </div>
  );
}
