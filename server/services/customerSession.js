import jwt from "jsonwebtoken";

export const CUSTOMER_COOKIE="nuurmart_customer";

export const CUSTOMER_AUDIENCE="nuurmart-customer";

export const CUSTOMER_SESSION_AGE=
  7*24*60*60*1000;

export function customerCookieOptions(){

  return {

    httpOnly:true,

    secure:process.env.NODE_ENV==="production",

    sameSite:"lax",

    path:"/"

  };

}

export function signCustomerToken(user){

  if(
    user.role!=="customer" ||
    user.isActive!==true ||
    !Number.isSafeInteger(user.tokenVersion) ||
    user.tokenVersion<0
  ){

    throw new Error(
      "Invalid customer session account"
    );

  }

  return jwt.sign(

    {
      sub:String(user._id),
      ver:user.tokenVersion
    },

    process.env.JWT_SECRET,

    {
      algorithm:"HS256",
      issuer:"nuurmart",
      audience:CUSTOMER_AUDIENCE,
      expiresIn:"7d"
    }

  );

}

export function verifyCustomerToken(token){

  const payload=jwt.verify(

    token,

    process.env.JWT_SECRET,

    {
      algorithms:["HS256"],
      issuer:"nuurmart",
      audience:CUSTOMER_AUDIENCE
    }

  );

  if(

    typeof payload!=="object" ||
    typeof payload.sub!=="string" ||
    !/^[a-f0-9]{24}$/i.test(payload.sub) ||
    !Number.isSafeInteger(payload.ver) ||
    payload.ver<0

  ){

    throw new Error("Invalid customer token");

  }

  return payload;

}

export function setCustomerCookie(res,user){

  const token=signCustomerToken(user);

  res.cookie(

    CUSTOMER_COOKIE,

    token,

    {
      ...customerCookieOptions(),
      maxAge:CUSTOMER_SESSION_AGE
    }

  );

}

export function clearCustomerCookie(res){

  res.clearCookie(
    CUSTOMER_COOKIE,
    customerCookieOptions()
  );

}

export function publicCustomer(user){

  const saved=user.savedAddress;

  return {

    id:String(user._id),
    name:user.name,
    email:user.email,
    role:"customer",

    emailVerified:Boolean(user.emailVerifiedAt),

    savedAddress:saved?{

      recipientName:saved.recipientName,
      phone:saved.phone,
      address:saved.address,
      deliveryArea:saved.deliveryArea

    }:null

  };

}
