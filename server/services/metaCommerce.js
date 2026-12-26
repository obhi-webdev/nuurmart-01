export class MetaCommerceError extends Error {

  constructor(message,status=400){

    super(message);
    this.status=status;
  }

}

function validId(value){

  return /^[a-f0-9]{24}$/i.test(
    String(value || "")
  );
}

export function buildProductLine(
  product,
  {
    variantId,
    quantity=1,
    requireStock=false
  }={}
){

  if(!product || product.isActive!==true){
    throw new MetaCommerceError(
      "Product unavailable",404
    );
  }

  if(
    !Number.isInteger(quantity) ||
    quantity<1 ||
    quantity>100
  ){
    throw new MetaCommerceError("Invalid quantity");
  }

  const id=String(product._id);

  if(!validId(id)){
    throw new MetaCommerceError("Invalid product");
  }

  const variants=product.variants || [];

  const variant=variantId
    ? variants.find(
        item=>
          String(item._id).toLowerCase()===
          String(variantId).toLowerCase()
      )
    : null;

  if(variantId && !variant){
    throw new MetaCommerceError("Invalid product variation");
  }

  if(requireStock && variants.length && !variant){
    throw new MetaCommerceError("Product variation required");
  }

  const selected=variant || product;

  if(
    requireStock &&
    (
      !Number.isInteger(selected.stock) ||
      selected.stock<quantity
    )
  ){
    throw new MetaCommerceError("Product stock unavailable");
  }

  const price=selected.salePrice ?? selected.regularPrice;

  if(
    typeof price!=="number" ||
    !Number.isFinite(price) ||
    price<0
  ){
    throw new MetaCommerceError("Invalid product price");
  }

  const minor=Math.round(price*100);

  if(
    !Number.isSafeInteger(minor) ||
    !Number.isSafeInteger(minor*quantity)
  ){
    throw new MetaCommerceError("Invalid product amount");
  }

  return {
    id,
    quantity,
    item_price:minor/100
  };

}

export function buildCommerceData(lines){

  if(!Array.isArray(lines) || !lines.length){
    throw new MetaCommerceError("Empty commerce event");
  }

  const quantity=lines.reduce(
    (sum,line)=>sum+line.quantity,0
  );

  const totalMinor=lines.reduce(
    (sum,line)=>
      sum+Math.round(line.item_price*100)*line.quantity,
    0
  );

  if(
    quantity>100 ||
    !Number.isSafeInteger(totalMinor)
  ){
    throw new MetaCommerceError("Commerce event limit exceeded");
  }

  return {
    content_type:"product",
    content_ids:[...new Set(lines.map(line=>line.id))],
    contents:lines,
    num_items:quantity,
    value:totalMinor/100,
    currency:"BDT"
  };

}

export async function buildCheckoutEvent(items,loadProduct){

  if(!Array.isArray(items) || !items.length){
    throw new MetaCommerceError("Empty checkout");
  }

  const seen=new Set();
  const lines=[];

  for(const item of items){

    const key=
      String(item.productId).toLowerCase()+":"+
      String(item.variantId || "base").toLowerCase();

    if(seen.has(key)){
      throw new MetaCommerceError("Duplicate checkout item");
    }

    seen.add(key);

    const product=await loadProduct(item.productId);

    lines.push(
      buildProductLine(product,{
        variantId:item.variantId,
        quantity:item.quantity,
        requireStock:true
      })
    );

  }

  return buildCommerceData(lines);

}
