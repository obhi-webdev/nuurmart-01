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
