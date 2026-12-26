import crypto from "node:crypto";

export function getImageKitConfig() {

  const config = {
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY
  };

  if (
    !config.urlEndpoint ||
    !config.publicKey ||
    !config.privateKey
  ) {
    throw new Error("ImageKit configuration missing");
  }

  const endpoint = new URL(config.urlEndpoint);

  if (endpoint.protocol !== "https:") {
    throw new Error("Invalid ImageKit endpoint");
  }

  return config;
}

function authorization() {
  const {privateKey} = getImageKitConfig();

  return "Basic " +
    Buffer.from(privateKey + ":").toString("base64");
}

export async function checkImageKit() {

  const response = await fetch(
    "https://api.imagekit.io/v1/files?limit=1",
    {
      headers: {
        Authorization: authorization()
      },
      signal: AbortSignal.timeout(15000)
    }
  );

  return {
    connected: response.ok,
    status: response.status
  };
}

export async function uploadImage(file, folder) {

  const extensions = {
    "image/jpeg":"jpg",
    "image/png":"png",
    "image/webp":"webp"
  };

  const extension = extensions[file.mimetype];

  if (!extension) {
    throw new Error("Unsupported image format");
  }

  const filename =
    crypto.randomUUID() + "." + extension;

  const form = new FormData();

  form.append(
    "file",
    new Blob([file.buffer], {
      type: file.mimetype
    }),
    filename
  );

  form.append("fileName", filename);
  form.append("folder", `/nuurmart/${folder}`);
  form.append("useUniqueFileName", "true");

  const response = await fetch(
    "https://upload.imagekit.io/api/v1/files/upload",
    {
      method: "POST",
      headers: {
        Authorization: authorization()
      },
      body: form,
      signal: AbortSignal.timeout(60000)
    }
  );

  if (!response.ok) {

    console.error(
      "ImageKit upload HTTP:",
      response.status
    );

    throw new Error("ImageKit upload failed");
  }

  const data = await response.json();

  if (!data.fileId || !data.url) {
    throw new Error("Invalid ImageKit response");
  }

  return {
    fileId: data.fileId,
    name: data.name,
    url: data.url,
    filePath: data.filePath,
    thumbnailUrl: data.thumbnailUrl,
    size: data.size,
    width: data.width,
    height: data.height
  };
}


export const mediaFolders = Object.freeze([
  "products",
  "categories",
  "brands",
  "banners",
  "branding",
  "reviews",
  "media"
]);

export function validateMediaQuery(input = {}) {

  const folder = input.folder ?? "media";
  const page = input.page ?? "1";
  const search = input.search ?? "";
  const sort = input.sort ?? "newest";

  if (!mediaFolders.includes(folder)) return null;

  if (
    typeof page !== "string" ||
    !/^[1-9][0-9]{0,2}$/.test(page)
  ) return null;

  if (
    typeof search !== "string" ||
    search.length > 100 ||
    !/^[a-zA-Z0-9_. -]*$/.test(search)
  ) return null;

  if (!["newest","oldest","name"].includes(sort)) {
    return null;
  }

  return {
    folder,
    page:Number(page),
    search:search.trim(),
    sort
  };
}

function safeMediaUrl(value) {

  if (typeof value !== "string") return "";

  try {

    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password
    ) return "";

    return url.href;

  } catch {
    return "";
  }
}

export async function listImages(input = {}) {

  const query = validateMediaQuery(input);

  if (!query) {
    throw new TypeError("Invalid media query");
  }

  const limit = 30;
  const path = `/nuurmart/${query.folder}/`;

  const endpoint = new URL(
    "https://api.imagekit.io/v1/files"
  );

  endpoint.searchParams.set("path",path);
  endpoint.searchParams.set("type","file");
  endpoint.searchParams.set("fileType","image");
  endpoint.searchParams.set("limit",String(limit+1));

  endpoint.searchParams.set(
    "skip",
    String((query.page-1)*limit)
  );

  endpoint.searchParams.set("sort",{
    newest:"DESC_CREATED",
    oldest:"ASC_CREATED",
    name:"ASC_NAME"
  }[query.sort]);

  if(query.search){

    endpoint.searchParams.set(
      "searchQuery",
      `name: "${query.search}"`
    );

  }

  const response = await fetch(endpoint,{

    headers:{
      Authorization:authorization()
    },

    signal:AbortSignal.timeout(20000)

  });

  if(!response.ok){
    throw new Error("Media provider unavailable");
  }

  const data = await response.json();

  if(!Array.isArray(data)){
    throw new Error("Invalid media response");
  }

  const files = data.slice(0,limit)

    .filter(file=>{

      if(
        !file ||
        file.type!=="file" ||
        file.fileType!=="image" ||
        file.isPrivateFile!==false ||
        file.isPublished===false ||
        typeof file.fileId!=="string" ||
        typeof file.filePath!=="string" ||
        !file.filePath.startsWith(path) ||
        !safeMediaUrl(file.url)
      ) return false;

      const relative = file.filePath.slice(
        path.length
      );

      return (
        relative.length>0 &&
        !relative.includes("/") &&
        relative!=="." &&
        relative!==".."
      );

    })

    .map(file=>({

      fileId:file.fileId,
      name:String(file.name||"").slice(0,250),
      filePath:file.filePath,
      url:safeMediaUrl(file.url),

      thumbnail:
        safeMediaUrl(file.thumbnail) ||
        safeMediaUrl(file.thumbnailUrl) ||
        safeMediaUrl(file.url),

      size:Number(file.size)||0,
      width:Number(file.width)||0,
      height:Number(file.height)||0,
      createdAt:file.createdAt||null

    }));

  return {
    files,
    folder:query.folder,
    page:query.page,
    hasMore:data.length>limit && query.page<999
  };
}
