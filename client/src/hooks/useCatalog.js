
import {useEffect,useState} from "react";

import {getCollectionProducts} from "../services/store";

const initial={

  key:"",

  items:[],

  title:"",

  total:0,

  ceiling:100,

  hasMore:false,

  loading:true,

  error:"",

  page:0

};

export default function useCatalog(filters,disabled=false){

  const key=JSON.stringify(filters);

  const [cursor,setCursor]=useState({key:"",page:1});

  const [attempt,setAttempt]=useState(0);

  const [result,setResult]=useState(initial);

  const page=cursor.key===key?cursor.page:1;

  useEffect(()=>{

    if(disabled)return;

    const controller=new AbortController();

    const query=JSON.parse(key);

    setResult(old=>({

      ...(page>1&&old.key===key
        ?old
        :{...initial,ceiling:old.ceiling}),

      key,

      loading:true,

      error:""

    }));

    const timer=setTimeout(async()=>{

      try{

        const data=await getCollectionProducts(

          query.slug,

          query,

          page,

          controller.signal

        );

        if(controller.signal.aborted)return;

        if(!data.success){

          throw new Error("Catalog unavailable");

        }

        setResult(old=>{

          const items=page>1&&old.key===key

            ?[...old.items,...data.products]

            :data.products;

          return {

            key,

            items:[...new Map(

              items.map(item=>[item._id,item])

            ).values()],

            total:data.pagination.total,

            title:data.collection.name,

            ceiling:data.priceCeiling,

            hasMore:data.pagination.hasMore,

            loading:false,

            error:"",

            page

          };

        });

      }catch(error){

        if(controller.signal.aborted)return;

        setResult(old=>({

          ...old,

          key,

          loading:false,

          error:error.response?.status===404

            ?"Collection not found."

            :"Unable to load products. Please try again."

        }));

      }

    },page===1?220:0);

    return ()=>{

      clearTimeout(timer);

      controller.abort();

    };

  },[key,page,attempt,disabled]);

  const current=result.key===key;

  const loading=!current||

    result.loading||

    (result.page!==page&&!result.error);

  return {

    ...result,

    items:current?result.items:[],

    total:current?result.total:0,

    error:current?result.error:"",

    loading,

    hasMore:current&&result.hasMore,

    loadMore(){

      if(!loading&&!result.error&&result.hasMore){

        setCursor({key,page:page+1});

      }

    },

    retry(){

      setAttempt(value=>value+1);

    }

  };

}
