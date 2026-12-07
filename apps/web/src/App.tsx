import { useEffect, useState } from "react";
import {
  ArrowRight,
  Leaf,
  MapPin,
  PackageCheck,
  HeartHandshake,
  TrendingUp,
  Clock3,
  Utensils,
  Building2,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
const API =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:4000" : "");
type Donation = {
  _id: string;
  foodName: string;
  category: string;
  quantity: number;
  unit: string;
  safePickupDeadline: string;
  description?: string;
};
type Stats = {
  completedDonations?: number;
  organizations?: number;
  redistributedKg?: number;
};

const sampleDonations: Donation[] = [
  {
    _id: "sample-1",
    foodName: "Vegetable lunch boxes",
    category: "prepared_meals",
    quantity: 24,
    unit: "portions",
    safePickupDeadline: "",
    description: "An example listing from a neighborhood café.",
  },
  {
    _id: "sample-2",
    foodName: "Surplus bread",
    category: "bakery",
    quantity: 16,
    unit: "loaves",
    safePickupDeadline: "",
    description: "An example listing for the end of a bakery shift.",
  },
  {
    _id: "sample-3",
    foodName: "Mixed vegetables",
    category: "produce",
    quantity: 12,
    unit: "kg",
    safePickupDeadline: "",
    description: "An example box of seasonal vegetables.",
  },
];

async function readJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(API + path, { signal });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

export default function App() {
  const [items, setItems] = useState<Donation[]>([]);
  const [stats, setStats] = useState<Stats>({});
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [mode, setMode] = useState<"loading" | "live" | "sample">(
    API ? "loading" : "sample",
  );
  useEffect(() => {
    if (!API) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    let active = true;
    Promise.all([
      readJson<{ items: Donation[] }>("/api/donations", controller.signal),
      readJson<Stats>("/api/analytics", controller.signal),
    ])
      .then(([donations, analytics]) => {
        if (!active) return;
        setItems(donations.items ?? []);
        setStats(analytics);
        setMode("live");
      })
      .catch(() => {
        if (active) setMode("sample");
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);
  const listings = mode === "sample" ? sampleDonations : items;
  const categories = [
    ...new Set(listings.map((donation) => donation.category)),
  ].sort();
  const search = query.trim().toLowerCase();
  const visible = listings.filter(
    (donation) =>
      (!category || donation.category === category) &&
      (!search ||
        [donation.foodName, donation.description].some((text) =>
          text?.toLowerCase().includes(search),
        )),
  );
  return (
    <div className="shell">
      <header>
        <a className="brand" href="#">
          <span>
            <Leaf />
          </span>
          food<b>resq</b>
        </a>
        <nav>
          <a href="#how">How it works</a>
          <a href="#impact">Our impact</a>
          <a href="#discover">Discover food</a>
        </nav>
        <a className="btn dark" href="#donate">
          Donate food <ArrowRight size={16} />
        </a>
      </header>
      <main>
        <section className="hero">
          <div>
            <small className="eyebrow">✳ FOOD RESCUE, REIMAGINED</small>
            <h1>
              Good food deserves
              <br />a <em>second chance.</em>
            </h1>
            <p>
              Every day, good food goes to waste while communities go without.
              We are building the bridge between the two.
            </p>
            <div className="actions">
              <a className="btn dark" href="#donate">
                I have surplus food <ArrowRight size={16} />
              </a>
              <a className="btn light" href="#discover">
                Find food nearby <MapPin size={16} />
              </a>
            </div>
            <div className="proof">
              <HeartHandshake /> Local businesses. Real communities. One less
              meal wasted.
            </div>
          </div>
          <div className="art">
            <div className="floating">
              <CheckCircle2 /> Food finds a home{" "}
              <small>Receiver matching workflow</small>
            </div>
            <div className="bowl">🥗</div>
            <div className="caption">
              SHARE MORE. <b>WASTE LESS.</b>
            </div>
          </div>
        </section>
        <section className="stats" id="impact">
          <div>
            <PackageCheck />
            <b>{stats.completedDonations ?? "—"}</b>
            <small>Rescues completed</small>
          </div>
          <div>
            <Building2 />
            <b>{stats.organizations ?? "—"}</b>
            <small>Community partners</small>
          </div>
          <div>
            <TrendingUp />
            <b>
              {stats.redistributedKg == null
                ? "—"
                : stats.redistributedKg + " kg"}
            </b>
            <small>Food redistributed</small>
          </div>
          <div className="quote">
            Small acts.
            <br />
            <em>Big change.</em>
          </div>
        </section>
        <section id="how" className="section">
          <small className="eyebrow">A SIMPLE WAY TO DO GOOD</small>
          <h2>
            From surplus to <em>smiles.</em>
          </h2>
          <div className="steps">
            <article>
              <span>01</span>
              <Utensils />
              <h3>Share what you have</h3>
              <p>
                Businesses list surplus food, quantities and safe pickup
                deadlines.
              </p>
            </article>
            <article>
              <span>02</span>
              <Sparkles />
              <h3>Find the right match</h3>
              <p>
                Explainable matching connects donations with nearby verified
                organizations.
              </p>
            </article>
            <article>
              <span>03</span>
              <HeartHandshake />
              <h3>Make it count</h3>
              <p>Coordinated pickups get good food to people who need it.</p>
            </article>
          </div>
        </section>
        <section id="discover" className="section">
          <small className="eyebrow">FRESH OPPORTUNITIES</small>
          <h2>
            Food waiting for a <em>home.</em>
          </h2>
          {mode === "sample" && (
            <p role="status">
              Sample listings. Pickup requests are unavailable in this demo.
            </p>
          )}
          {listings.length > 0 && (
            <div className="donation-filters">
              <label>
                Search donations
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <label>
                Food category
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                >
                  <option value="">All categories</option>
                  {categories.map((value) => (
                    <option key={value} value={value}>
                      {value.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </label>
              <p role="status">
                {visible.length} {visible.length === 1 ? "listing" : "listings"}
              </p>
            </div>
          )}
          {mode === "loading" ? (
            <p role="status">Loading donations…</p>
          ) : visible.length === 0 ? (
            <div className="empty">
              {listings.length > 0
                ? "No donations match these filters."
                : "No live listings yet. New donations will appear here."}
            </div>
          ) : (
            <div className="cards">
              {visible.map((d, i) => (
                <article className="food" key={d._id}>
                  <div className={"emoji e" + (i % 3)}>
                    {["🥘", "🥐", "🥬"][i % 3]}
                  </div>
                  <small>{d.category.replace(/_/g, " ")}</small>
                  <h3>{d.foodName}</h3>
                  <p>
                    {d.quantity} {d.unit}
                    {d.safePickupDeadline &&
                      ` · pickup by ${new Date(d.safePickupDeadline).toLocaleString()}`}
                  </p>
                  <details>
                    <summary>Donation details</summary>
                    <p>
                      {d.description ||
                        "No handling notes are available for this listing."}
                    </p>
                  </details>
                </article>
              ))}
            </div>
          )}
        </section>
        <section id="donate" className="cta">
          <div>
            <small className="eyebrow">BE PART OF THE CHANGE</small>
            <h2>
              Good food. Good people.
              <br />
              <em>A better tomorrow.</em>
            </h2>
            <p>
              Whether you have food to share or people to feed, there is a place
              for you here.
            </p>
            <a className="btn dark" href="mailto:hello@foodresq.org">
              Join the movement <ArrowRight size={16} />
            </a>
          </div>
          <div className="planet">🌍</div>
        </section>
      </main>
      <footer>
        <a className="brand" href="#">
          <Leaf />
          food<b>resq</b>
        </a>
        <span>Built for a world where good food finds its people.</span>
        <a href="/account/">Log in or sign up</a>
        <span>© 2026 FoodResQ</span>
      </footer>
    </div>
  );
}
