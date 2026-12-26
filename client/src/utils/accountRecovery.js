

const routes=Object.freeze({

  "/account/forgot-password":"forgot",
  "/account/reset-password":"reset",
  "/account/verify-email":"verify"

});

export function getRecoveryMode(pathname){

  if(typeof pathname!=="string")return null;

  const path=pathname.replace(/\/+$/,"");

  return Object.hasOwn(routes,path)
    ?routes[path]
    :null;

}

export function validRecoveryToken(token){

  return typeof token==="string" &&
    /^[a-f0-9]{64}$/.test(token);

}

export function readRecoveryToken(hash){

  if(typeof hash!=="string")return null;

  const params=new URLSearchParams(
    hash.replace(/^#/,"")
  );

  const values=params.getAll("token");

  if(values.length!==1)return null;

  return validRecoveryToken(values[0])
    ?values[0]
    :null;

}

export function validRecoveryPassword(password){

  return typeof password==="string" &&
    Array.from(password).length>=12 &&
    new TextEncoder().encode(password).length<=72;

}

export function captureRecoveryLocation(location,history){

  const mode=getRecoveryMode(location.pathname);

  if(!mode)return null;

  const token=mode==="forgot"
    ?null
    :readRecoveryToken(location.hash);

  try{

    history.replaceState(
      null,
      "",
      location.pathname
    );

  }catch{

    return {mode,token:null};

  }

  return {mode,token};

}
