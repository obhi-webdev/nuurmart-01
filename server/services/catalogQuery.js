
export const SORTS={

  default:{createdAt:-1,_id:-1},

  newest:{createdAt:-1,_id:-1},

  "price-asc":{catalogPrice:1,_id:1},

  "price-desc":{catalogPrice:-1,_id:-1},

  "name-asc":{name:1,_id:1},

  "name-desc":{name:-1,_id:-1}

};

export const FLAGS=[

  "Best Selling",

  "Free Delivery",

  "New Arrival",

  "PRE ORDER"

];

function invalid(){

  const error=new Error("Invalid catalog filters");

  error.status=400;

  throw error;

}

function integer(value,fallback,max){

  if(value===undefined)return fallback;

  if(
    typeof value!=="string" ||
    !/^[1-9]\d*$/.test(value)
  )invalid();

  const number=Number(value);

  if(!Number.isSafeInteger(number)||number>max)invalid();

  return number;

}

function money(value,fallback){

  if(value===undefined)return fallback;

  if(

    typeof value!=="string" ||

    !/^\d+(?:\.\d{1,2})?$/.test(value)

  )invalid();

  const number=Number(value);

  if(!Number.isFinite(number)||number>100000000)invalid();

  return number;

}

function array(value,max,length){

  if(value===undefined)return [];

  if(typeof value!=="string"||value.length>10000)invalid();

  let result;

  try{

    result=JSON.parse(value);

  }catch{

    invalid();

  }

  if(

    !Array.isArray(result) ||

    result.length>max ||

    result.some(v=>

      typeof v!=="string" ||

      !v.trim() ||

      v.length>length

    )

  )invalid();

  return [...new Set(result)];

}

export function escapeSearch(value){

  return value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");

}

export function parseCatalogQuery(query){

  const allowed=new Set([

    "page","limit","search","sort",

    "min","max","brands","flags"

  ]);

  if(Object.keys(query).some(key=>!allowed.has(key))){

    invalid();

  }

  const page=integer(query.page,1,10000);

  const limit=integer(query.limit,20,50);

  const sort=query.sort??"default";

  if(

    typeof sort!=="string" ||

    !Object.hasOwn(SORTS,sort)

  )invalid();

  const search=query.search??"";

  if(typeof search!=="string"||search.length>100)invalid();

  const min=money(query.min,0);

  const max=money(query.max,null);

  if(max!==null&&max<min)invalid();

  const brands=array(query.brands,50,150);

  const flags=array(query.flags,4,30);

  if(flags.some(flag=>!FLAGS.includes(flag)))invalid();

  return {

    page,limit,sort,

    search:search.trim(),

    min,max,brands,flags

  };

}

export function buildCatalogPipeline(

  slug,

  query,

  categoryId=null,

  brandIds=[]

){

  const base={isActive:true};

  const conditions=[];

  if(slug==="offer-zone"){

    conditions.push({

      $expr:{

        $and:[

          {$ne:[{$ifNull:["$salePrice",null]},null]},

          {$lt:["$salePrice","$regularPrice"]}

        ]

      }

    });

  }else if(slug!=="all"){

    base.category=categoryId;

  }

  if(query.search){

    const regex=escapeSearch(query.search);

    conditions.push({

      $or:[

        {name:{$regex:regex,$options:"i"}},

        {sku:{$regex:regex,$options:"i"}},

        {tags:{$regex:regex,$options:"i"}}

      ]

    });

  }

  if(conditions.length)base.$and=conditions;

  const filters={};

  const price={$gte:query.min};

  if(query.max!==null)price.$lte=query.max;

  filters.catalogPrice=price;

  if(query.brands.length){

    filters.brand={$in:brandIds};

  }

  if(query.flags.length){

    filters.$or=query.flags.flatMap(flag=>

      flag==="Best Selling"
        ?[{isBestSelling:true},{badge:flag}]
        :[{badge:flag}]

    );

  }

  return [

    {$match:base},

    {$project:{

      name:1,

      slug:1,

      sku:1,

      category:1,

      brand:1,

      mainImage:1,

      images:1,

      regularPrice:1,

      salePrice:1,

      stock:1,

      variants:1,

      badge:1,

      isBestSelling:1,

      isFeatured:1,

      isActive:1,

      createdAt:1

    }},

    {$set:{

      catalogPrice:{$ifNull:["$salePrice","$regularPrice"]}

    }},

    {$facet:{

      ceiling:[

        {$group:{_id:null,max:{$max:"$catalogPrice"}}}

      ],

      total:[

        {$match:filters},

        {$count:"count"}

      ],

      products:[

        {$match:filters},

        {$sort:SORTS[query.sort]},

        {$skip:(query.page-1)*query.limit},

        {$limit:query.limit},

        {$project:{catalogPrice:0}}

      ]

    }}

  ];

}
