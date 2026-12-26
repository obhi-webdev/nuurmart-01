import axios from "axios";

const api=axios.create({

  baseURL:"/api/store/account",

  withCredentials:true,

  timeout:15000

});

export async function getCustomer(signal){

  const {data}=await api.get("/me",{signal});

  return data.user;

}

export async function registerCustomer(payload){

  const {data}=await api.post(
    "/register",payload
  );

  return data.user;

}

export async function loginCustomer(payload){

  const {data}=await api.post(
    "/login",payload
  );

  return data.user;

}

export async function updateCustomerProfile(payload){

  const {data}=await api.patch(
    "/profile",payload
  );

  return data.user;

}

export async function changeCustomerPassword(payload){

  const {data}=await api.post(
    "/change-password",payload
  );

  return data;

}

export async function logoutCustomer(){

  const {data}=await api.post("/logout",{});

  return data;

}

export function customerError(error){

  return error.response?.data?.message ||

    "Unable to connect. Please try again.";

}


export async function getCustomerOrders(page=1,signal){

  const response=await fetch(
    "/api/store/account/orders?page="+encodeURIComponent(page),
    {
      credentials:"same-origin",
      cache:"no-store",
      signal
    }
  );

  if(!response.ok){

    const error=new Error(
      response.status===401
        ? "Your session expired. Please sign in again."
        : "Unable to load your orders."
    );

    error.status=response.status;

    throw error;

  }

  return response.json();

}


export async function getEmailRecoveryStatus(signal){

  const {data}=await api.get(
    "/recovery/status",{signal}
  );

  return data.enabled===true;

}

export async function requestPasswordRecovery(email){

  const {data}=await api.post(
    "/recovery/forgot-password",{email}
  );

  return data;

}

export async function resetCustomerPassword(token,password){

  const {data}=await api.post(
    "/recovery/reset-password",
    {token,password}
  );

  return data;

}

export async function verifyCustomerEmail(token){

  const {data}=await api.post(
    "/recovery/verify-email",{token}
  );

  return data;

}

export async function resendCustomerVerification(){

  const {data}=await api.post(
    "/recovery/resend-verification",{}
  );

  return data;

}
