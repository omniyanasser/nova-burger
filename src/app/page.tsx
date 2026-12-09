import { CartProvider } from "../components/cart";
import { CartDrawer } from "../components/cart-drawer";
import { MenuSection } from "../components/menu-section";
import { Navbar } from "../components/navbar";
import { Tall } from "../components/tall/tall";
import { LOGO, RESTAURANT, WHATSAPP } from "../menu";

/* Tells Google & link previews this is a real restaurant. */
const restaurantLd = {
  "@context": "https://schema.org",
  "@type": "Restaurant",
  name: RESTAURANT.name,
  alternateName: "مطعم نوفا برجر",
  telephone: `+${WHATSAPP}`,
  servesCuisine: ["Burgers", "Fried Chicken"],
  priceRange: "EGP",
  image: "/og.jpg",
  logo: LOGO,
  hasMenu: "#menu",
  ...(RESTAURANT.address ? { address: RESTAURANT.address } : {}),
  acceptsReservations: false,
};

export default function Page() {
  return (
    <CartProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurantLd) }} />
      <Navbar />
      <main>
        <Tall />
        <MenuSection />
      </main>

      <footer className="ft" id="contact">
        <div className="ft-in">
          <div className="ft-brand">
            <img src={LOGO} alt="" width={64} height={64} />
            <div>
              <p className="ft-name">
                NOVA <b>BURGER</b>
              </p>
              <p className="ft-tag">سماش برجر وفرايد تشكن، بيتعملوا فريش وقت الطلب.</p>
              {RESTAURANT.address ? <p className="ft-tag">📍 {RESTAURANT.address}</p> : null}
              {RESTAURANT.hours ? <p className="ft-tag">🕒 {RESTAURANT.hours}</p> : null}
            </div>
          </div>
          <div className="ft-links">
            <a href={`tel:${RESTAURANT.phone}`}>
              <span>اتصل بينا</span>
              <b dir="ltr">{RESTAURANT.phone}</b>
            </a>
            <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer">
              <span>واتساب</span>
              <b dir="ltr">{RESTAURANT.phone}</b>
            </a>
          </div>
        </div>
        <p className="ft-copy">© {new Date().getFullYear()} {RESTAURANT.name} · كل الحقوق محفوظة</p>
      </footer>

      <CartDrawer />
    </CartProvider>
  );
}
