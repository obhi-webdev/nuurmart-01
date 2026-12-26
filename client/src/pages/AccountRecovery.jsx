

import {
  useState,
  useRef,
  useEffect
} from "react";

import {

  Mail,
  ShieldCheck,
  LockKeyhole,
  ArrowLeft,
  Eye,
  EyeOff,
  CheckCircle2

} from "lucide-react";

import {

  getEmailRecoveryStatus,
  requestPasswordRecovery,
  resetCustomerPassword,
  verifyCustomerEmail

} from "../services/customer";

import {

  validRecoveryToken,
  validRecoveryPassword

} from "../utils/accountRecovery";

import "../styles/account-recovery.css";

const headings={

  forgot:{
    title:"Forgot your password?",
    description:"Enter your account email address to request a secure password reset link."
  },

  reset:{
    title:"Create a new password",
    description:"Choose a strong password to secure your Nuurmart account."
  },

  verify:{
    title:"Verify your email",
    description:"Confirm your email address to help keep your account secure."
  }

};

function PasswordInput({

  label,
  value,
  onChange,
  disabled

}){

  const [visible,setVisible]=useState(false);

  return (

    <label className="nre-field">

      <span>{label}</span>

      <div className="nre-password">

        <input

          type={visible?"text":"password"}

          value={value}
          onChange={event=>onChange(event.target.value)}

          autoComplete="new-password"

          minLength={12}
          maxLength={72}

          required
          disabled={disabled}

        />

        <button

          type="button"

          aria-label={
            visible?"Hide password":"Show password"
          }

          onClick={()=>setVisible(value=>!value)}

          disabled={disabled}

        >

          {visible?<EyeOff size={19}/>:<Eye size={19}/>}

        </button>

      </div>

    </label>

  );

}

export default function AccountRecovery({

  mode,
  initialToken

}){

  const tokenRef=useRef(initialToken);

  const lock=useRef(false);

  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");

  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState(false);

  const [available,setAvailable]=useState(null);

  const content=headings[mode]||headings.forgot;

  const invalidLink=

    mode!=="forgot" &&
    !validRecoveryToken(tokenRef.current) &&
    !success;

  useEffect(()=>{

    document.title=content.title+" | Nuurmart";

    if(mode!=="forgot")return;

    const controller=new AbortController();

    getEmailRecoveryStatus(controller.signal)

      .then(enabled=>{

        if(!controller.signal.aborted){
          setAvailable(enabled);
        }

      })

      .catch(()=>{

        if(!controller.signal.aborted){
          setAvailable(null);
        }

      });

    return ()=>controller.abort();

  },[mode,content.title]);

  async function submit(event){

    event.preventDefault();

    if(
      lock.current ||
      success ||
      invalidLink
    )return;

    setError("");

    if(mode==="reset"){

      if(!validRecoveryPassword(password)){

        return setError(
          "Use at least 12 characters and no more than 72 UTF-8 bytes."
        );

      }

      if(password!==confirm){

        return setError("Passwords do not match.");

      }

    }

    lock.current=true;
    setBusy(true);

    try{

      if(mode==="forgot"){

        await requestPasswordRecovery(
          email.trim()
        );

      }else if(mode==="reset"){

        await resetCustomerPassword(
          tokenRef.current,
          password
        );

      }else if(mode==="verify"){

        await verifyCustomerEmail(
          tokenRef.current
        );

      }

      tokenRef.current=null;

      setPassword("");
      setConfirm("");
      setSuccess(true);

    }catch(err){

      const status=err.response?.status;

      if(status===429){

        setError(
          "Too many requests. Please wait before trying again."
        );

      }else if(status===503){

        setError(
          "Email service is temporarily unavailable. Please try again later."
        );

      }else if(status===400){

        setError(
          mode==="forgot"
            ?"Please enter a valid email address."
            :"This link may be invalid or expired. Request a new link if needed."
        );

      }else{

        setError(
          "Unable to confirm the result. Please try again."
        );

      }

    }finally{

      lock.current=false;
      setBusy(false);

    }

  }

  return (

    <main className="nre-page">

      <a className="nre-brand" href="/" rel="noreferrer">

        NUURMART

      </a>

      <section className="nre-card">

        <div className="nre-icon">

          {success?<CheckCircle2 size={33}/>:

            mode==="forgot"?<Mail size={33}/>:

            mode==="verify"?<ShieldCheck size={33}/>:

            <LockKeyhole size={33}/>

          }

        </div>

        {success?(

          <div className="nre-success" role="status">

            <h1>

              {mode==="forgot"
                ?"Check your email"
                :mode==="reset"
                  ?"Password updated"
                  :"Email verified"}

            </h1>

            <p>

              {mode==="forgot"

                ?"If an eligible account exists, a reset email will be sent. Please check your inbox and spam folder."

                :mode==="reset"

                  ?"Your password has been reset. Sign in with your new password."

                  :"Your email address has been verified successfully."

              }

            </p>

            <a

              className="nre-primary"
              href="/account"
              rel="noreferrer"

            >

              {mode==="reset"
                ?"Sign in with new password"
                :"Back to my account"}

            </a>

          </div>

        ):invalidLink?(

          <div className="nre-success">

            <h1>Invalid or expired link</h1>

            <p>

              Open the original email link again or request a new one.

            </p>

            <a

              className="nre-primary"

              href={
                mode==="reset"
                  ?"/account/forgot-password"
                  :"/account"
              }

              rel="noreferrer"

            >

              {mode==="reset"
                ?"Request a new reset link"
                :"Return to my account"}

            </a>

          </div>

        ):(

          <>

            <h1>{content.title}</h1>

            <p>{content.description}</p>

            {mode==="forgot" && available===false && (

              <div className="nre-warning" role="status">

                Password recovery email is currently unavailable.

                Please try again later.

              </div>

            )}

            <form className="nre-form" onSubmit={submit}>

              {mode==="forgot" && (

                <label className="nre-field">

                  <span>Email address</span>

                  <input

                    type="email"

                    autoComplete="email"

                    value={email}
                    onChange={event=>setEmail(event.target.value)}

                    placeholder="you@example.com"

                    maxLength={254}

                    required
                    disabled={busy}

                  />

                </label>

              )}

              {mode==="reset" && (

                <>

                  <PasswordInput

                    label="New password"
                    value={password}
                    onChange={setPassword}
                    disabled={busy}

                  />

                  <small className="nre-help">

                    Use at least 12 characters.

                  </small>

                  <PasswordInput

                    label="Confirm new password"
                    value={confirm}
                    onChange={setConfirm}
                    disabled={busy}

                  />

                </>

              )}

              {error && (

                <div className="nre-error" role="alert">

                  {error}

                </div>

              )}

              <button

                type="submit"
                className="nre-primary"

                disabled={busy ||
                  (mode==="forgot" && available===false)}

              >

                {busy

                  ?"Please wait..."

                  :mode==="forgot"

                    ?"Send Reset Link"

                    :mode==="reset"

                      ?"Reset Password"

                      :"Verify Email"

                }

              </button>

            </form>

          </>

        )}

        <a

          href="/account"
          className="nre-back"
          rel="noreferrer"

        >

          <ArrowLeft size={17}/>

          Back to account

        </a>

      </section>

      <a

        className="nre-privacy"
        href="/privacy-policy"
        rel="noreferrer"

      >

        Privacy Policy

      </a>

    </main>

  );

}
