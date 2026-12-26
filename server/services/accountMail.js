
import nodemailer from "nodemailer";

export function getMailConfig(){

  const host=process.env.SMTP_HOST?.trim();
  const port=Number(process.env.SMTP_PORT||587);
  const user=process.env.SMTP_USER;
  const pass=process.env.SMTP_PASS;
  const from=process.env.MAIL_FROM;
  const publicUrl=process.env.MAIL_PUBLIC_URL;

  if(
    !host || !user || !pass ||
    !from || !publicUrl
  ){
    throw new Error("Email service not configured");
  }

  if(
    !/^[a-zA-Z0-9.-]+$/.test(host) ||
    ![465,587].includes(port) ||
    /[\r\n]/.test(from)
  ){
    throw new Error("Invalid email configuration");
  }

  const url=new URL(publicUrl);

  const localDevelopment=
    process.env.NODE_ENV!=="production" &&
    url.protocol==="http:" &&
    ["localhost","127.0.0.1"].includes(url.hostname);

  if(
    (url.protocol!=="https:" && !localDevelopment) ||
    url.username || url.password ||
    url.search || url.hash ||
    url.pathname!=="/"
  ){
    throw new Error("Invalid public website URL");
  }

  return {
    host,port,user,pass,from,
    secure:port===465,
    origin:url.origin
  };

}

export function isMailConfigured(){

  try{

    getMailConfig();
    return true;

  }catch{

    return false;

  }

}

export function accountActionLink(purpose,token,origin){

  const paths={
    reset:"/account/reset-password",
    verify:"/account/verify-email"
  };

  if(!Object.hasOwn(paths,purpose)){
    throw new Error("Invalid email purpose");
  }

  if(!/^[a-f0-9]{64}$/.test(token)){
    throw new Error("Invalid action token");
  }

  const url=new URL(paths[purpose],origin);

  url.hash=new URLSearchParams({token}).toString();

  return url.toString();

}

export async function sendAccountEmail(action){

  const config=getMailConfig();

  const transport=nodemailer.createTransport({

    host:config.host,
    port:config.port,
    secure:config.secure,

    requireTLS:!config.secure,

    auth:{
      user:config.user,
      pass:config.pass
    },

    tls:{
      rejectUnauthorized:true
    },

    connectionTimeout:10000,
    greetingTimeout:10000,
    socketTimeout:20000

  });

  const link=accountActionLink(
    action.purpose,
    action.token,
    config.origin
  );

  const reset=action.purpose==="reset";

  try{

    await transport.sendMail({

      from:config.from,
      to:action.to,

      subject:reset
        ? "Reset your Nuurmart password"
        : "Verify your Nuurmart email address",

      text:[
        reset
          ? "A password reset was requested for your Nuurmart account."
          : "Please verify your Nuurmart email address.",

        "",
        link,
        "",

        reset
          ? "This link expires in 20 minutes."
          : "This link expires in 24 hours.",

        "",
        "If you did not request this, you can ignore this email.",
        "",
        "Nuurmart"
      ].join("\n")

    });

  }finally{

    transport.close();

  }

}
