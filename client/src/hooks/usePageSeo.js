
import {useEffect} from "react";

function updateTag(selector,element,attributes){

  document.head.querySelectorAll(selector)
    .forEach(node=>node.remove());

  if(!attributes)return;

  const node=document.createElement(element);

  for(const [key,value] of Object.entries(attributes)){
    node.setAttribute(key,String(value));
  }

  document.head.appendChild(node);
}

function meta(key,value,type="name"){

  updateTag(
    `meta[${type}="${key}"]`,
    "meta",
    value===null||value===undefined
      ?null
      :{[type]:key,content:value}
  );
}

export function applyPageSeo(data){

  document.title=data.title||"Nuurmart";

  meta("description",data.description||"");
  meta("robots",data.robots||"noindex, nofollow");
  meta("nuurmart-seo-path",data.path||"/");

  updateTag(
    'link[rel="canonical"]',
    "link",
    data.canonical
      ?{rel:"canonical",href:data.canonical}
      :null
  );

  const properties={
    "og:title":data.title,
    "og:description":data.description,
    "og:url":data.canonical,
    "og:type":data.type,
    "og:site_name":data.siteName,
    "og:image":data.image
  };

  for(const [key,value] of Object.entries(properties)){
    meta(key,data.canonical&&value?value:null,"property");
  }

  const twitter={
    "twitter:card":data.image?"summary_large_image":"summary",
    "twitter:title":data.title,
    "twitter:description":data.description,
    "twitter:image":data.image
  };

  for(const [key,value] of Object.entries(twitter)){
    meta(key,data.canonical&&value?value:null);
  }

  document.head.querySelectorAll("#nuurmart-schema")
    .forEach(node=>node.remove());

  if(data.schema){

    const node=document.createElement("script");

    node.type="application/ld+json";
    node.id="nuurmart-schema";
    node.textContent=JSON.stringify(data.schema);

    document.head.appendChild(node);

  }

}

export default function usePageSeo(path,searching=false){

  useEffect(()=>{

    const controller=new AbortController();

    const normalized=path.replace(/\/+$/,"")||"/";

    const privatePath=
      /^\/(?:account|admin|checkout|track-order|wishlist|cart)(?:\/|$)/i.test(normalized) ||
      normalized==="/collections/wishlist";

    function temporary(title="Nuurmart"){

      applyPageSeo({
        path:normalized,
        title,
        description:"",
        robots:"noindex, nofollow",
        canonical:null,
        schema:null
      });

    }

    if(privatePath||searching){

      temporary(
        searching?"Search Results | Nuurmart":"Nuurmart"
      );

      return;

    }

    const previous=document.head.querySelector(
      'meta[name="nuurmart-seo-path"]'
    )?.content;

    if(previous&&previous!==normalized){
      temporary();
    }

    fetch(
      "/api/store/seo?path="+encodeURIComponent(path),
      {
        signal:controller.signal,
        credentials:"omit",
        cache:"no-store"
      }
    )

      .then(response=>{
        if(!response.ok)throw new Error("SEO unavailable");
        return response.json();
      })

      .then(data=>{
        if(!controller.signal.aborted&&data.success&&data.metadata){
          applyPageSeo(data.metadata);
        }
      })

      .catch(()=>{});

    return ()=>controller.abort();

  },[path,searching]);

}
