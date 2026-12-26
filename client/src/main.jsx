

import {StrictMode,lazy,Suspense} from "react";
import {createRoot} from "react-dom/client";

import "./index.css";

import {
  captureRecoveryLocation
} from "./utils/accountRecovery";

const recovery=captureRecoveryLocation(

  window.location,

  window.history

);

const App=lazy(()=>import("./App.jsx"));

const AdminApp=lazy(
  ()=>import("./admin/AdminApp.jsx")
);

const AccountRecovery=lazy(
  ()=>import("./pages/AccountRecovery.jsx")
);

if(recovery){

  const meta=document.createElement("meta");

  meta.name="referrer";
  meta.content="no-referrer";

  document.head.appendChild(meta);

  let robots=document.head.querySelector(
    'meta[name="robots"]'
  );

  if(!robots){
    robots=document.createElement("meta");
    robots.name="robots";
    document.head.appendChild(robots);
  }

  robots.content="noindex, nofollow";

}

function Loading(){

  return (

    <div style={{

      minHeight:"100vh",
      display:"grid",
      placeItems:"center",
      color:"#52655a",
      fontSize:"14px"

    }}>

      Loading Nuurmart...

    </div>

  );

}

createRoot(
  document.getElementById("root")
).render(

  <StrictMode>

    <Suspense fallback={<Loading/>}>

      {recovery?(

        <AccountRecovery

          mode={recovery.mode}

          initialToken={recovery.token}

        />

      ):/^\/admin(?:\/|$)/.test(
        window.location.pathname
      )?(

        <AdminApp/>

      ):(

        <App/>

      )}

    </Suspense>

  </StrictMode>

);
