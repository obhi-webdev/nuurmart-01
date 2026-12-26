
import {useEffect,useRef,useState} from "react";

import {

  getAccountWishlist,

  setAccountWishlistItem,

  mergeGuestWishlist,

  getGuestProducts

} from "../services/wishlist";

import {

  WISHLIST_KEY,

  loadGuestWishlist,

  saveGuestWishlist,

  toggleWishlistId

} from "../utils/wishlist";

const empty={

  productIds:[],

  products:[],

  unavailableIds:[]

};

export default function useWishlist(account){

  const [guestIds,setGuestIds]=useState(loadGuestWishlist);

  const guestRef=useRef(guestIds);

  const [snapshot,setSnapshot]=useState(null);

  const [revision,setRevision]=useState(0);

  const [busyScope,setBusyScope]=useState(null);

  const lock=useRef(null);

  const scope=account.loading || account.error

    ?null

    :account.customer

      ?"customer:"+String(account.customer.id)

      :"guest";

  const guestKey=scope==="guest"

    ?guestIds.join(",")

    :"";

  const key=scope

    ?scope+":"+guestKey+":"+revision

    :null;

  const context=useRef({scope,key});

  context.current={scope,key};

  function updateGuest(ids){

    guestRef.current=ids;

    setGuestIds(ids);

    saveGuestWishlist(ids);

  }

  useEffect(()=>{

    function sync(event){

      if(event.key===WISHLIST_KEY || event.key===null){

        const ids=loadGuestWishlist();

        guestRef.current=ids;

        setGuestIds(ids);

      }

    }

    window.addEventListener("storage",sync);

    return ()=>window.removeEventListener("storage",sync);

  },[]);

  useEffect(()=>{

    if(!scope || !key) return;

    const controller=new AbortController();

    const task=scope==="guest"

      ?guestIds.length

        ?getGuestProducts(guestIds,controller.signal)

        :Promise.resolve(empty)

      :getAccountWishlist(controller.signal);

    task.then(data=>{

      if(

        !controller.signal.aborted &&

        context.current.key===key

      ){

        setSnapshot({key,data,error:""});

      }

    }).catch(error=>{

      if(

        !controller.signal.aborted &&

        context.current.key===key

      ){

        setSnapshot({

          key,

          data:null,

          error:error.response?.data?.message ||

            "Unable to load your wishlist."

        });

      }

    });

    return ()=>controller.abort();

  },[scope,key]);

  const current=snapshot?.key===key

    ?snapshot

    :null;

  const data=current?.data || empty;

  const ids=scope==="guest"

    ?guestIds

    :scope ? data.productIds || [] : [];

  const busy=Boolean(scope && busyScope===scope);

  const loading=Boolean(

    account.loading ||

    (scope && !current)

  );

  const error=account.error || current?.error || "";

  const blocked=

    !scope ||

    busy ||

    (scope!=="guest" && !current?.data);

  function refresh(){

    if(busy) return;

    if(!scope){

      account.refresh();

      return;

    }

    setRevision(value=>value+1);

  }

  async function run(task){

    if(!scope || scope==="guest" || lock.current){

      throw new Error("Please wait and try again.");

    }

    if(!current?.data){

      throw new Error("Refresh your wishlist first.");

    }

    const token=Symbol();

    const activeScope=scope;

    const activeKey=key;

    lock.current=token;

    setBusyScope(activeScope);

    try{

      const result=await task();

      if(

        context.current.scope!==activeScope ||

        context.current.key!==activeKey

      ){

        throw new Error("Your account changed. Please try again.");

      }

      setSnapshot({

        key:activeKey,

        data:result,

        error:""

      });

      return result;

    }catch(error){

      if(

        error.response?.status===401 &&

        context.current.scope===activeScope

      ){

        account.refresh();

      }

      throw error;

    }finally{

      if(lock.current===token){

        lock.current=null;

        setBusyScope(null);

      }

    }

  }

  async function toggle(productId){

    const id=String(productId).toLowerCase();

    if(!scope || blocked){

      throw new Error("Please wait for your wishlist.");

    }

    if(scope==="guest"){

      const added=!guestRef.current.includes(id);

      updateGuest(
        toggleWishlistId(guestRef.current,id)
      );

      return added;

    }

    const added=!ids.includes(id);

    await run(
      ()=>setAccountWishlistItem(id,added)
    );

    return added;

  }

  async function remove(id){

    if(blocked){

      throw new Error("Please wait for your wishlist.");

    }

    if(scope==="guest"){

      updateGuest(

        guestRef.current.filter(value=>value!==id)

      );

      return;

    }

    await run(
      ()=>setAccountWishlistItem(id,false)
    );

  }

  async function importGuest(){

    if(blocked || scope==="guest") return 0;

    const submitted=[...guestRef.current];

    if(!submitted.length) return 0;

    const result=await run(

      ()=>mergeGuestWishlist(submitted)

    );

    const imported=submitted.filter(

      id=>result.productIds.includes(id)

    );

    const importedSet=new Set(imported);

    updateGuest(

      guestRef.current.filter(

        id=>!importedSet.has(id)

      )

    );

    return imported.length;

  }

  return {

    ids,

    products:data.products || [],

    unavailableIds:data.unavailableIds || [],

    guestCount:guestIds.length,

    loading,

    error,

    busy,

    blocked,

    signedIn:Boolean(scope && scope!=="guest"),

    refresh,

    toggle,

    remove,

    importGuest

  };

}
