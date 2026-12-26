import Order from "../models/Order.js";

const DAY = 86400000;
const OFFSET = 6*60*60*1000;

const statuses = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled"
];

function parseDate(value){

  if(
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ){
    throw new Error("Invalid date");
  }

  const time = Date.parse(value+"T00:00:00.000Z");

  if(
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0,10)!==value ||
    Number(value.slice(0,4))<2010
  ){
    throw new Error("Invalid date");
  }

  return time;
}

export function parseSalesRange(from,to){

  const first = parseDate(from);
  const last = parseDate(to);
  const days = Math.round((last-first)/DAY)+1;

  if(days<1 || days>366){
    throw new Error("Select a date range of 1 to 366 days");
  }

  return {
    start:new Date(first-OFFSET),
    end:new Date(last+DAY-OFFSET),
    days,
    dates:Array.from(
      {length:days},
      (_,i)=>new Date(first+i*DAY)
        .toISOString().slice(0,10)
    )
  };
}

export async function getSalesAnalytics(range){

  const paid = {
    $and:[
      {$eq:["$status","delivered"]},
      {$eq:["$paymentStatus","paid"]}
    ]
  };

  const sumPaid = field=>({
    $sum:{$cond:[paid,field,0]}
  });

  const matchPaid = {
    status:"delivered",
    paymentStatus:"paid"
  };

  const [result] = await Order.aggregate([

    {
      $match:{
        createdAt:{
          $gte:range.start,
          $lt:range.end
        }
      }
    },

    {
      $facet:{

        summary:[
          {
            $group:{
              _id:null,
              orders:{$sum:1},
              paidOrders:sumPaid(1),
              revenueMinor:sumPaid("$totalMinor"),
              productSalesMinor:sumPaid({
                $subtract:[
                  "$subtotalMinor",
                  {$ifNull:["$discountMinor",0]}
                ]
              }),

              discountMinor:sumPaid({
                $ifNull:["$discountMinor",0]
              }),
              deliveryMinor:sumPaid("$deliveryChargeMinor")
            }
          }
        ],

        statusBreakdown:[
          {
            $group:{
              _id:"$status",
              count:{$sum:1}
            }
          }
        ],

        daily:[
          {
            $group:{
              _id:{
                $dateToString:{
                  format:"%Y-%m-%d",
                  date:"$createdAt",
                  timezone:"+06:00"
                }
              },
              orders:{$sum:1},
              revenueMinor:sumPaid("$totalMinor")
            }
          },
          {$sort:{_id:1}}
        ],

        topProducts:[
          {$match:matchPaid},
          {$sort:{createdAt:-1,_id:-1}},
          {$unwind:"$items"},
          {$match:{"items.productId":{$ne:null}}},
          {
            $group:{
              _id:"$items.productId",
              name:{$first:"$items.name"},
              quantity:{$sum:"$items.quantity"},
              revenueMinor:{
                $sum:{
                  $ifNull:[
                    "$items.netLineTotalMinor",
                    "$items.lineTotalMinor"
                  ]
                }
              }
            }
          },
          {$sort:{quantity:-1,revenueMinor:-1,_id:1}},
          {$limit:10}
        ],

        customers:[
          {
            $match:{
              "customer.phone":{
                $type:"string",
                $ne:""
              },
              status:{$ne:"cancelled"}
            }
          },
          {
            $group:{
              _id:"$customer.phone",
              orders:{$sum:1}
            }
          },
          {
            $group:{
              _id:null,
              total:{$sum:1},
              repeats:{
                $sum:{
                  $cond:[
                    {$gt:["$orders",1]},
                    1,
                    0
                  ]
                }
              }
            }
          }
        ]

      }
    }

  ]).allowDiskUse(true).option({maxTimeMS:15000});

  const summary = result?.summary?.[0] || {};

  const orderCount = summary.orders || 0;
  const paidOrders = summary.paidOrders || 0;
  const revenueMinor = summary.revenueMinor || 0;

  const statusBreakdown = Object.fromEntries(
    statuses.map(status=>[
      status,
      result?.statusBreakdown?.find(
        item=>item._id===status
      )?.count || 0
    ])
  );

  const customerData = result?.customers?.[0] || {};

  const customers = customerData.total || 0;
  const repeats = customerData.repeats || 0;

  const dailyMap = new Map(
    (result?.daily || []).map(item=>[item._id,item])
  );

  return {
    timezone:"Asia/Dhaka",
    from:range.dates[0],
    to:range.dates.at(-1),

    summary:{
      orders:orderCount,
      paidOrders,
      revenueMinor,
      productSalesMinor:summary.productSalesMinor || 0,

      discountMinor:summary.discountMinor || 0,
      deliveryMinor:summary.deliveryMinor || 0,

      averageOrderMinor:paidOrders
        ? Math.round(revenueMinor/paidOrders)
        : 0,

      cancellationRate:orderCount
        ? Number(
            (statusBreakdown.cancelled/orderCount*100)
            .toFixed(2)
          )
        : 0,

      customers,
      repeatCustomers:repeats,

      repeatCustomerRate:customers
        ? Number((repeats/customers*100).toFixed(2))
        : 0
    },

    statusBreakdown,

    daily:range.dates.map(date=>({
      date,
      orders:dailyMap.get(date)?.orders || 0,
      revenueMinor:dailyMap.get(date)?.revenueMinor || 0
    })),

    topProducts:result?.topProducts || []
  };
}
