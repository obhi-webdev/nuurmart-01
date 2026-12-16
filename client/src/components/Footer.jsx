import { ShoppingBag, MapPin, Phone, Mail } from "lucide-react";



function Facebook({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M14 21v-8h3l.5-4H14V7c0-1 .3-2 2-2h2V2h-3c-3 0-5 2-5 5v2H7v4h3v8z"/>
    </svg>
  );
}

function Instagram({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="5"/>
      <circle cx="12" cy="12" r="4"/>
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor"/>
    </svg>
  );
}


export default function Footer({settings,onNotice,onCategory}) {

  const columns = [
    {
      title:"Information",
      links:["About us","Contact us","Company Information",
        "Terms & Conditions","Privacy Policy","Careers"]
    },
    {
      title:"Shop By",
      links:["Oil & Ghee","Honey","Dates",
        "Spices","Nuts & Seeds","Beverage"]
    },
    {
      title:"Support",
      links:["Support Center","How to Order",
        "Order Tracking","Payment","Shipping","FAQ"]
    },
    {
      title:"Consumer Policy",
      links:["Happy Return","Refund Policy",
        "Exchange","Cancellation","Pre-Order"]
    }
  ];

  const categoryMap = {
    "Oil & Ghee":"oil-ghee",
    "Honey":"honey",
    "Dates":"dates",
    "Spices":"spices",
    "Nuts & Seeds":"nuts",
    "Beverage":"beverage"
  };

  return (
    <footer className="footer" id="footer">
      <div className="site-container">

        <div className="footer-grid">

          <div className="footer-company">

            <a href="/" className="brand-logo">
              {settings?.footerLogo || settings?.logo ? (
                <img
                  src={settings.footerLogo || settings.logo}
                  alt="Nuurmart"
                />
              ) : (
                <>
                  <ShoppingBag size={38}/>
                  <span>Nuurmart</span>
                </>
              )}
            </a>

            <p>
              Nuurmart — your online destination for
              natural food and everyday essentials.
            </p>

            {settings?.address && (
              <div><MapPin size={16}/>{settings.address}</div>
            )}

            {settings?.phone && (
              <div><Phone size={16}/>{settings.phone}</div>
            )}

            {settings?.email && (
              <div><Mail size={16}/>{settings.email}</div>
            )}

            <div className="social-links">
              <button onClick={() => onNotice("Facebook")}>
                <Facebook size={18}/>
              </button>
              <button onClick={() => onNotice("Instagram")}>
                <Instagram size={18}/>
              </button>
            </div>

          </div>

          {columns.map(column => (
            <div className="footer-column" key={column.title}>
              <h3>{column.title}</h3>

              {column.links.map(link => (
                <button
                  key={link}
                  onClick={() =>
                    categoryMap[link]
                      ? onCategory(categoryMap[link])
                      : onNotice(link)
                  }
                >
                  {link}
                </button>
              ))}
            </div>
          ))}

        </div>

        <div className="footer-bottom">
          <span>
            Copyright © {new Date().getFullYear()} Nuurmart
          </span>
          <span>Cash on Delivery</span>
        </div>

      </div>
    </footer>
  );
}
