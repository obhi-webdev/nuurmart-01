export const demoCategories = [
  {name:"Organic", slug:"organic", icon:"🌿"},
  {name:"Gurr", slug:"gurr", icon:"🟤"},
  {name:"Honey", slug:"honey", icon:"🍯"},
  {name:"Dates", slug:"dates", icon:"🌴"},
  {name:"Spices", slug:"spices", icon:"🌶️"},
  {name:"Nuts & Seeds", slug:"nuts", icon:"🥜"},
  {name:"Beverage", slug:"beverage", icon:"🍵"},
  {name:"Rice", slug:"rice", icon:"🌾"},
  {name:"Oil & Ghee", slug:"oil-ghee", icon:"🫒"},
  {name:"Pickle", slug:"pickle", icon:"🫙"}
];

const make = (
  id, name, regularPrice, salePrice,
  category, icon, badge = ""
) => ({
  _id: `demo-${id}`,
  slug: `demo-${id}`,
  name,
  regularPrice,
  salePrice,
  category: {slug: category},
  icon,
  badge,
  stock: 100,
  demo: true
});

export const demoProducts = [
  make(1,"Deshi Mustard Oil 5 Liter",1800,1700,
    "oil-ghee","🫒","Best Selling"),
  make(2,"Sundarban Honey 1kg",2500,2400,
    "honey","🍯","Best Selling"),
  make(3,"Black Seed Honey 1kg",1600,1550,
    "honey","🍯"),
  make(4,"Pure Gawa Ghee 1kg",1990,1940,
    "oil-ghee","🫙","Best Selling"),
  make(5,"Natural Honey 500gm",800,750,
    "honey","🍯","New Arrival"),
  make(6,"Lychee Flower Honey 1kg",1200,1100,
    "honey","🍯"),
  make(7,"Organic Honey 250gm",450,400,
    "honey","🍯"),
  make(8,"Premium Medjool Dates 1kg",2700,2500,
    "dates","🌴"),
  make(9,"Safawi Dates 1kg",1300,null,
    "dates","🌴"),
  make(10,"Ajwa Dates 500gm",1100,null,
    "dates","🌴"),
  make(11,"Medjool Large Dates 1kg",2200,null,
    "dates","🌴"),
  make(12,"Premium Ajwa Dates 1kg",2500,2200,
    "dates","🌴"),
  make(13,"Mashkalai Dal 1kg",300,null,
    "cooking","🌾"),
  make(14,"Premium Masala 250gm",750,null,
    "cooking","🌶️"),
  make(15,"Cumin Powder 500gm",880,null,
    "cooking","🌶️"),
  make(16,"Shahi Masala Combo",1800,1700,
    "cooking","🌶️"),
  make(17,"Organic Olive Oil 500ml",1400,null,
    "organic","��"),
  make(18,"Organic Coconut Milk",650,null,
    "organic","🥥"),
  make(19,"Coconut Sugar 500gm",800,750,
    "organic","🥥"),
  make(20,"Organic Coconut Vinegar",650,null,
    "organic","🥥"),
  make(21,"Premium Almond 1kg",1600,null,
    "nuts","🥜"),
  make(22,"Natural Food Combo",2500,2200,
    "combo","🎁"),
  make(23,"Honey & Dates Combo",3000,2700,
    "combo","🎁"),
  make(24,"Family Grocery Combo",4000,3500,
    "combo","🎁"),
  make(25,"Healthy Breakfast Combo",2200,1950,
    "combo","🎁"),
  make(26,"Premium Organic Combo",1800,1650,
    "combo","🎁")
];

export const demoSections = [
  {title:"All Natural Honey",slug:"honey"},
  {title:"Exclusive Combo Deals",slug:"combo"},
  {title:"Premium Dates",slug:"dates"},
  {title:"Cooking Essentials",slug:"cooking"},
  {title:"Organic Certified",slug:"organic"}
];

export const demoBrands = [
  {name:"NUUR ORGANIC"},
  {name:"NUUR FOODS"},
  {name:"NATURAL HARVEST"},
  {name:"PURE ROOTS"}
];
