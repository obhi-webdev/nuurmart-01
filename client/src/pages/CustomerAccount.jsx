import CustomerOrders from "../components/CustomerOrders";
import {ShoppingBag as CustomerOrdersIcon} from "lucide-react";
import {useRef,useState} from "react";

import {

  UserRound,
  Mail,
  LockKeyhole,
  MapPin,
  LogOut,
  ShieldCheck,
  ArrowLeft,
  Eye,
  EyeOff,
  RefreshCw

} from "lucide-react";

import {toast} from "react-hot-toast";

import {

  registerCustomer,
  loginCustomer,
  updateCustomerProfile,
  changeCustomerPassword,
  logoutCustomer,
  customerError,

  getCustomer,

  resendCustomerVerification

} from "../services/customer";

import "../styles/customer-account.css";
import "../styles/account-recovery.css";

function PasswordField({

  label,
  value,
  onChange,
  autoComplete="current-password",
  disabled=false,
  minLength

}){

  const [visible,setVisible]=useState(false);

  return (

    <label className="nca-field">

      <span>{label}</span>

      <div className="nca-password">

        <input

          type={visible?"text":"password"}

          value={value}

          onChange={e=>onChange(e.target.value)}

          autoComplete={autoComplete}

          minLength={minLength}

          maxLength={72}

          required

          disabled={disabled}

        />

        <button

          type="button"

          aria-label={visible?"Hide password":"Show password"}

          onClick={()=>setVisible(v=>!v)}

        >

          {visible?<EyeOff size={18}/>:<Eye size={18}/>}

        </button>

      </div>

    </label>

  );

}

function validNewPassword(password){

  return (

    Array.from(password).length>=12 &&

    new TextEncoder().encode(password).length<=72

  );

}

function AuthenticationForm({onAuthenticated}){

  const [register,setRegister]=useState(false);

  const [name,setName]=useState("");

  const [email,setEmail]=useState("");

  const [password,setPassword]=useState("");

  const [confirm,setConfirm]=useState("");

  const [error,setError]=useState("");

  const [busy,setBusy]=useState(false);

  const lock=useRef(false);

  function switchMode(next){

    if(lock.current)return;

    setRegister(next);
    setError("");
    setPassword("");
    setConfirm("");

  }

  async function submit(event){

    event.preventDefault();

    if(lock.current)return;

    setError("");

    if(register){

      if(name.trim().length<2){

        return setError("Enter your full name.");

      }

      if(!validNewPassword(password)){

        return setError(
          "Use at least 12 characters and no more than 72 UTF-8 bytes."
        );

      }

      if(password!==confirm){

        return setError("Passwords do not match.");

      }

    }

    if(new TextEncoder().encode(password).length>72){

      return setError("Password is too long.");

    }

    lock.current=true;
    setBusy(true);

    try{

      const payload={

        email:email.trim(),

        password,

        ...(register?{name:name.trim()}:{})

      };

      const user=register

        ? await registerCustomer(payload)

        : await loginCustomer(payload);

      setPassword("");
      setConfirm("");

      onAuthenticated(user);

      toast.success(
        register
          ?"Account created successfully"
          :"Signed in successfully"
      );

    }catch(error){

      setError(customerError(error));

    }finally{

      lock.current=false;

      setBusy(false);

    }

  }

  return (

    <section className="nca-auth">

      <div className="nca-auth-intro">

        <div className="nca-account-icon">

          <UserRound size={30}/>

        </div>

        <h1>

          {register?"Create your account":"Welcome back"}

        </h1>

        <p>

          {register

            ?"Create an account for a better shopping experience."

            :"Sign in to your Nuurmart account."}

        </p>

      </div>

      <div className="nca-auth-tabs">

        <button

          type="button"

          className={!register?"active":""}

          disabled={busy}

          onClick={()=>switchMode(false)}

        >

          Sign In

        </button>

        <button

          type="button"

          className={register?"active":""}

          disabled={busy}

          onClick={()=>switchMode(true)}

        >

          Create Account

        </button>

      </div>

      <form className="nca-form" onSubmit={submit}>

        {register && (

          <label className="nca-field">

            <span>Full name</span>

            <input

              autoComplete="name"

              value={name}

              onChange={e=>setName(e.target.value)}

              minLength={2}

              maxLength={100}

              required

              disabled={busy}

            />

          </label>

        )}

        <label className="nca-field">

          <span>Email address</span>

          <input

            type="email"

            autoComplete="email"

            value={email}

            maxLength={254}

            onChange={e=>setEmail(e.target.value)}

            required

            disabled={busy}

          />

        </label>

        <PasswordField

          label="Password"

          value={password}

          onChange={setPassword}

          autoComplete={register?"new-password":"current-password"}

          disabled={busy}

          minLength={register?12:undefined}

        />

        {!register && !busy && (

          <a

            className="nca-forgot"
            href="/account/forgot-password"
            rel="noreferrer"

          >

            Forgot password?

          </a>

        )}

        {register && (

          <>

            <small className="nca-help">

              Use at least 12 characters.

            </small>

            <PasswordField

              label="Confirm password"

              value={confirm}

              onChange={setConfirm}

              autoComplete="new-password"

              disabled={busy}

              minLength={12}

            />

          </>

        )}

        {error && (

          <div className="nca-error" role="alert">

            {error}

          </div>

        )}

        <button

          type="submit"

          className="nca-primary"

          disabled={busy}

        >

          {busy

            ?"Please wait..."

            :register?"Create Account":"Sign In"}

        </button>

      </form>

      <a className="nca-back" href="/">

        <ArrowLeft size={16}/>

        Continue shopping

      </a>

      <a className="nca-privacy" href="/privacy-policy">

        Privacy Policy

      </a>

    </section>

  );

}

const emptyAddress={

  recipientName:"",

  phone:"",

  address:"",

  deliveryArea:"outside-dhaka"

};

function AccountDashboard({customer,onCustomerChange}){

  const [tab,setTab]=useState("profile");

  const [name,setName]=useState(customer.name);

  const [hasAddress,setHasAddress]=useState(

    Boolean(customer.savedAddress)

  );

  const [address,setAddress]=useState(

    customer.savedAddress || {...emptyAddress}

  );

  const [currentPassword,setCurrentPassword]=useState("");

  const [newPassword,setNewPassword]=useState("");

  const [confirm,setConfirm]=useState("");

  const [busy,setBusy]=useState(false);

  const [error,setError]=useState("");

  const [notice,setNotice]=useState("");

  const lock=useRef(false);

  function openTab(next){

    if(lock.current)return;

    setTab(next);
    setError("");
    setNotice("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirm("");

  }

  async function run(task){

    if(lock.current)return;

    lock.current=true;

    setBusy(true);
    setError("");
    setNotice("");

    try{

      await task();

    }catch(error){

      if(error.response?.status===401){

        toast.error("Please sign in again");

        onCustomerChange(null);

      }else{

        setError(customerError(error));

      }

    }finally{

      lock.current=false;
      setBusy(false);

    }

  }

  function setAddressField(key,value){

    setAddress(old=>({

      ...old,

      [key]:value

    }));

  }

  async function saveProfile(event){

    event.preventDefault();

    if(lock.current)return;

    await run(async()=>{

      const updated=await updateCustomerProfile({

        name:name.trim(),

        savedAddress:hasAddress?

          {

            recipientName:address.recipientName.trim(),

            phone:address.phone.trim(),

            address:address.address.trim(),

            deliveryArea:address.deliveryArea

          }

          :null

      });

      setName(updated.name);

      setAddress(

        updated.savedAddress || {...emptyAddress}

      );

      setHasAddress(Boolean(updated.savedAddress));

      onCustomerChange(updated);

      setNotice("Your account information was saved.");

    });

  }

  async function savePassword(event){

    event.preventDefault();

    if(lock.current)return;

    if(!validNewPassword(newPassword)){

      return setError(

        "Use at least 12 characters and no more than 72 UTF-8 bytes."

      );

    }

    if(newPassword!==confirm){

      return setError("Passwords do not match.");

    }

    if(newPassword===currentPassword){

      return setError("Choose a different password.");

    }

    await run(async()=>{

      await changeCustomerPassword({

        currentPassword,

        newPassword

      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");

      onCustomerChange(null);

      toast.success(

        "Password changed. Sign in with your new password."

      );

    });

  }

  async function resendVerification(){

    await run(async()=>{

      await resendCustomerVerification();

      setNotice(
        "If verification is required, an email will be sent. Please check your inbox and spam folder."
      );

    });

  }

  async function refreshVerification(){

    await run(async()=>{

      const latest=await getCustomer();

      onCustomerChange(latest);

      setNotice(

        latest.emailVerified

          ?"Your email address is verified."

          :"Email verification is still pending."

      );

    });

  }

  async function logout(){

    await run(async()=>{

      await logoutCustomer();

      onCustomerChange(null);

      toast.success("Signed out successfully");

    });

  }

  return (

    <div className="nca-dashboard">

      <aside className="nca-sidebar">

        <div className="nca-user">

          <div className="nca-avatar">

            {customer.name?.charAt(0)?.toUpperCase()||"C"}

          </div>

          <div>

            <strong>{customer.name}</strong>

            <small>{customer.email}</small>

          </div>

        </div>

        <nav aria-label="Account navigation">

          <button

            type="button"

            disabled={busy}

            className={tab==="profile"?"active":""}

            onClick={()=>openTab("profile")}

          >

            <UserRound size={19}/>

            My Profile

          </button>

          <button

            type="button"

            disabled={busy}

            className={tab==="address"?"active":""}

            onClick={()=>openTab("address")}

          >

            <MapPin size={19}/>

            Delivery Address

          </button>

          <button
            type="button"
            className={tab==="orders"?"active":""}
            onClick={()=>openTab("orders")}
          >
            <CustomerOrdersIcon size={19}/> My Orders
          </button>

          <button

            type="button"

            disabled={busy}

            className={tab==="password"?"active":""}

            onClick={()=>openTab("password")}

          >

            <LockKeyhole size={19}/>

            Change Password

          </button>

          <button

            type="button"

            disabled={busy}

            onClick={logout}

          >

            <LogOut size={19}/>

            Logout

          </button>

        </nav>

      </aside>

      <section className="nca-panel">

        <h1>

          {{

            profile:"My Profile",

            address:"Delivery Address",

            orders:"My Orders",
            password:"Change Password"

          }[tab]}

        </h1>

        {error && (

          <div className="nca-error" role="alert">

            {error}

          </div>

        )}

        {notice && (

          <div className="nca-notice" role="status">

            {notice}

          </div>

        )}

        {tab==="profile" && (

          <form

            className="nca-form"

            onSubmit={saveProfile}

          >

            <label className="nca-field">

              <span>Full name</span>

              <input

                value={name}

                onChange={e=>setName(e.target.value)}

                minLength={2}

                maxLength={100}

                required

                disabled={busy}

              />

            </label>

            <label className="nca-field">

              <span>Email address</span>

              <input

                type="email"

                value={customer.email}

                readOnly

              />

            </label>

            <div className={
              "nca-email-status"+
              (customer.emailVerified?" verified":"")
            }>

              <div className="nca-email-heading">

                {customer.emailVerified
                  ?<ShieldCheck size={20}/>
                  :<Mail size={20}/>}

                {customer.emailVerified
                  ?"Email verified"
                  :"Email not verified"}

              </div>

              {!customer.emailVerified && (

                <>

                  <p>

                    Verify your email address to help keep
                    your account secure.

                  </p>

                  <div className="nca-email-actions">

                    <button

                      type="button"
                      disabled={busy}
                      onClick={resendVerification}

                    >

                      Resend Verification Email

                    </button>

                    <button

                      type="button"
                      disabled={busy}
                      onClick={refreshVerification}

                    >

                      Check Verification Status

                    </button>

                  </div>

                </>

              )}

            </div>

            <button

              className="nca-primary"

              type="submit"

              disabled={busy}

            >

              {busy?"Saving...":"Save Profile"}

            </button>

          </form>

        )}

        {tab==="address" && (

          <form className="nca-form" onSubmit={saveProfile}>

            <label className="nca-checkbox">

              <input

                type="checkbox"

                checked={hasAddress}

                disabled={busy}

                onChange={e=>setHasAddress(e.target.checked)}

              />

              Save a delivery address

            </label>

            {hasAddress && (

              <>

                <label className="nca-field">

                  <span>Recipient name</span>

                  <input

                    value={address.recipientName}

                    onChange={e=>setAddressField("recipientName",e.target.value)}

                    minLength={2}

                    maxLength={100}

                    required

                    disabled={busy}

                  />

                </label>

                <label className="nca-field">

                  <span>Phone number</span>

                  <input

                    type="tel"

                    autoComplete="tel"

                    value={address.phone}

                    onChange={e=>setAddressField("phone",e.target.value)}

                    required

                    disabled={busy}

                  />

                </label>

                <label className="nca-field">

                  <span>Delivery area</span>

                  <select

                    value={address.deliveryArea}

                    onChange={e=>setAddressField("deliveryArea",e.target.value)}

                    disabled={busy}

                  >

                    <option value="inside-dhaka">

                      Inside Dhaka

                    </option>

                    <option value="outside-dhaka">

                      Outside Dhaka

                    </option>

                  </select>

                </label>

                <label className="nca-field">

                  <span>Full address</span>

                  <textarea

                    rows={4}

                    value={address.address}

                    onChange={e=>setAddressField("address",e.target.value)}

                    minLength={8}

                    maxLength={500}

                    required

                    disabled={busy}

                  />

                </label>

              </>

            )}

            <button

              className="nca-primary"

              type="submit"

              disabled={busy}

            >

              {busy?"Saving...":"Save Address"}

            </button>

          </form>

        )}

        {tab==="orders" && (

          <CustomerOrders
            key={customer.id}
            onSessionExpired={()=>onCustomerChange(null)}
          />

        )}

        {tab==="password" && (

          <form

            className="nca-form"

            onSubmit={savePassword}

          >

            <p className="nca-help">

              Changing your password signs you out of all sessions.

            </p>

            <PasswordField

              label="Current password"

              value={currentPassword}

              onChange={setCurrentPassword}

              disabled={busy}

            />

            <PasswordField

              label="New password"

              value={newPassword}

              onChange={setNewPassword}

              autoComplete="new-password"

              minLength={12}

              disabled={busy}

            />

            <PasswordField

              label="Confirm new password"

              value={confirm}

              onChange={setConfirm}

              autoComplete="new-password"

              minLength={12}

              disabled={busy}

            />

            <button

              className="nca-primary"

              type="submit"

              disabled={busy}

            >

              {busy?"Updating...":"Change Password"}

            </button>

          </form>

        )}

      </section>

    </div>

  );

}

export default function CustomerAccount({

  customer,

  loading,

  error,

  onRefresh,

  onCustomerChange

}){

  return (

    <main className="site-container nca-page">

      {loading ? (

        <section className="nca-status">

          <RefreshCw size={24}/>

          Checking your account...

        </section>

      ) : error ? (

        <section className="nca-status">

          <ShieldCheck size={32}/>

          <h2>Unable to load account</h2>

          <p>{error}</p>

          <button

            type="button"

            className="nca-primary"

            onClick={onRefresh}

          >

            Try again

          </button>

        </section>

      ) : customer ? (

        <AccountDashboard

          key={customer.id}

          customer={customer}

          onCustomerChange={onCustomerChange}

        />

      ) : (

        <AuthenticationForm

          onAuthenticated={onCustomerChange}

        />

      )}

    </main>

  );

}
