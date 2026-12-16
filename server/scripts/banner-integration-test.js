import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";

const base = "http://localhost:5173";
const password = fs.readFileSync(0,"utf8");

let cookie = "";
let bannerId;
let passed = 0;

function pass(message) {
  passed++;
  console.log("PASS:",message);
}

async function request(
  path,
  method="GET",
  body,
  expected=200,
  authenticated=true
) {

  const response = await fetch(base+path,{

    method,

    headers:{
      Origin:base,
      "Content-Type":"application/json",
      ...(authenticated && cookie
        ? {Cookie:cookie}
        : {})
    },

    ...(body!==undefined
      ? {body:JSON.stringify(body)}
      : {}),

    signal:AbortSignal.timeout(20000)

  });

  assert.equal(response.status,expected,
    `${method} ${path}: HTTP ${response.status}`
  );

  return {
    response,
    data:await response.json()
  };

}

const tag = "QA-BANNER-"+crypto.randomUUID();

try {

  await request(
    "/api/admin/banners","GET",undefined,401,false
  );

  pass("Unauthorized banner access blocked");

  const login = await request(
    "/api/admin/auth/login",
    "POST",
    {
      email:"admin@gmail.com",
      password
    }
  );

  cookie = login.response.headers
    .get("set-cookie")?.split(";")[0];

  assert.ok(cookie);

  pass("Super Admin login");

  await request("/api/admin/banners");

  pass("Admin banner list");

  const payload = {
    title:tag,
    desktopImage:"https://example.com/qa-banner.jpg",
    mobileImage:"https://example.com/qa-mobile.jpg",
    position:"hero",
    link:"/collections/honey",
    sortOrder:99999,
    isActive:false
  };

  const created = await request(
    "/api/admin/banners",
    "POST",
    payload,
    201
  );

  bannerId = created.data.item._id;

  assert.ok(bannerId);

  pass("Draft banner created");

  const draftStore = await request(
    "/api/store/banners"
  );

  assert.ok(
    !draftStore.data.banners.some(
      b=>b._id===bannerId
    )
  );

  pass("Draft hidden from public store");

  const updated = await request(
    "/api/admin/banners/"+bannerId,
    "PUT",
    {
      ...payload,
      title:tag+"-updated",
      sortOrder:99998
    }
  );

  assert.equal(
    updated.data.item.sortOrder,99998
  );

  pass("Banner update");

  await request(
    "/api/admin/banners/"+bannerId+"/status",
    "PATCH",
    {isActive:true}
  );

  pass("Banner published");

  const publicBanners = await request(
    "/api/store/banners"
  );

  assert.ok(
    publicBanners.data.banners.some(
      b=>b._id===bannerId
    )
  );

  pass("Published banner visible in public API");

  const homepage = await request(
    "/api/store/homepage"
  );

  assert.ok(
    homepage.data.banners.some(
      b=>b._id===bannerId
    )
  );

  pass("Homepage banner synchronization");

  await request(
    "/api/admin/banners/"+bannerId+"/status",
    "PATCH",
    {isActive:false}
  );

  const hidden = await request(
    "/api/store/banners"
  );

  assert.ok(
    !hidden.data.banners.some(
      b=>b._id===bannerId
    )
  );

  pass("Banner unpublished successfully");

  await request(
    "/api/admin/banners/"+bannerId,
    "DELETE"
  );

  const deletedId = bannerId;

  const list = await request(
    "/api/admin/banners"
  );

  assert.ok(
    !list.data.items.some(
      b=>b._id===deletedId
    )
  );

  bannerId = null;

  pass("Temporary banner deleted");

  console.log("");
  console.log("TOTAL CHECKS PASSED:",passed);

} catch(error) {

  console.error("TEST FAILED:",error.message);
  process.exitCode = 1;

} finally {

  if (bannerId && cookie) {

    try {

      await request(
        "/api/admin/banners/"+bannerId+"/status",
        "PATCH",
        {isActive:false}
      );

    } catch {

      console.log("WARNING: Unpublish cleanup failed");

    }

    try {

      await request(
        "/api/admin/banners/"+bannerId,
        "DELETE"
      );

      console.log("PASS: Temporary banner cleanup");

    } catch {

      console.log(
        "WARNING: Temporary banner cleanup failed",
        bannerId
      );

      process.exitCode = 1;

    }

  }

  console.log("Test identifier:",tag);

}
