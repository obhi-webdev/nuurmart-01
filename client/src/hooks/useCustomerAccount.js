import {useEffect,useState,useCallback} from "react";

import {
  getCustomer,
  customerError
} from "../services/customer";

export default function useCustomerAccount(){

  const [customer,setCustomer]=useState(null);

  const [loading,setLoading]=useState(true);

  const [error,setError]=useState("");

  const [revision,setRevision]=useState(0);

  const refresh=useCallback(()=>{

    setRevision(value=>value+1);

  },[]);

  useEffect(()=>{

    const controller=new AbortController();

    setLoading(true);
    setError("");

    getCustomer(controller.signal)

      .then(user=>{

        if(controller.signal.aborted)return;

        setCustomer(user);

      })

      .catch(error=>{

        if(controller.signal.aborted)return;

        setCustomer(null);

        if(error.response?.status!==401){

          setError(customerError(error));

        }

      })

      .finally(()=>{

        if(!controller.signal.aborted){

          setLoading(false);

        }

      });

    return ()=>controller.abort();

  },[revision]);

  return {

    customer,
    setCustomer,
    loading,
    error,
    refresh

  };

}
