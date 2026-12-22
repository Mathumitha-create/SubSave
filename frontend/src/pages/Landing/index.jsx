import { motion, useReducedMotion } from "framer-motion";
import homeIllustration from "../../assets/subsave-home.webp";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Leaf,
  Layers3,
  ScanLine,
  CalendarDays,
  Plus,
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api, err } from "../../services/api";
import { money } from "../../utils/format";
import { Brand } from "../../components/common/index";
export function Landing() {
  const reducedMotion = useReducedMotion();
  async function demo() {
    try {
      await api.post("/auth/demo");
      window.location.assign("/app");
    } catch (e) {
      err(e);
    }
  }
  const [spend, setSpend] = useState(3000),
    [unused, setUnused] = useState(20);
  return (
    <div className="landing">
      <nav>
        <Link className="logo" to="/">
          <span>
            <Leaf size={22} />
          </span>
          SubSave<span className="logo-dot">.</span>
        </Link>
        <div className="landing-links">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#benefits">Benefits</a>
        </div>
        <div className="nav-actions">
          <Link to="/login">Sign in</Link>
          <Link className="btn" to="/register">
            Get started <ArrowUpRight size={16} />
          </Link>
        </div>
      </nav>
      <section className="hero home-hero">
        <div className="hero-layout">
          <motion.div
            className="hero-copy"
            initial={
              reducedMotion
                ? false
                : {
                    opacity: 0,
                    y: 18,
                  }
            }
            animate={{
              opacity: 1,
              y: 0,
            }}
            transition={{
              duration: 0.55,
            }}
          >
            <div className="eyebrow">
              <span className="pulse" /> A little clarity. A lot less waste.
            </div>
            <h1>
              Your subscriptions.
              <br />
              <span>Under control.</span>
            </h1>
            <p>
              More streaming. Less money slipping away. Track every
              subscription, spot what you don’t use, and make room for what
              matters.
            </p>
            <div className="hero-actions">
              <Link className="btn" to="/register">
                Start saving <ArrowRight size={17} />
              </Link>
              <button className="btn secondary" onClick={demo}>
                Try demo <ArrowUpRight size={16} />
              </button>
              <a className="hero-feature-link" href="#features">
                Explore features
              </a>
            </div>
            <div className="hero-note">
              <ShieldCheck size={15} /> Your finances, your decisions. Always.
            </div>
            <div className="hero-proof-points">
              <span>
                <Layers3 size={14} />
                One organized space
              </span>
              <span>
                <ScanLine size={14} />
                Clear, explainable insights
              </span>
            </div>
          </motion.div>
          <motion.div
            className="hero-art"
            initial={
              reducedMotion
                ? false
                : {
                    opacity: 0,
                    scale: 0.96,
                  }
            }
            animate={{
              opacity: 1,
              scale: 1,
            }}
            transition={{
              duration: 0.7,
              delay: 0.1,
            }}
          >
            <img
              className="hero-illustration"
              src={homeIllustration}
              alt="Emerald glass wallet, gold coins and a calendar surrounded by subscription icons"
              width="1254"
              height="1254"
              fetchPriority="high"
            />
            <motion.div
              className="floating-home-card floating-subscriptions"
              animate={
                reducedMotion
                  ? {}
                  : {
                      y: [0, -9, 0],
                      rotate: [-3, -1, -3],
                    }
              }
              transition={{
                duration: 5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <div className="floating-card-brands">
                <Brand
                  s={{
                    name: "Netflix",
                  }}
                />
                <Brand
                  s={{
                    name: "Spotify",
                  }}
                />
                <Brand
                  s={{
                    name: "YouTube Premium",
                  }}
                />
              </div>
              <strong>Your favorites. One place.</strong>
              <small>A clearer view of every subscription</small>
            </motion.div>
            <motion.div
              className="floating-home-card floating-reminder"
              animate={
                reducedMotion
                  ? {}
                  : {
                      y: [0, 8, 0],
                      rotate: [2, 0, 2],
                    }
              }
              transition={{
                duration: 6,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 0.4,
              }}
            >
              <span className="reminder-check">
                <ShieldCheck size={21} />
              </span>
              <div>
                <strong>Stay a step ahead.</strong>
                <small>Renewal reminders, without the guesswork.</small>
              </div>
            </motion.div>
            <span className="art-caption">
              A little less waste. A lot more possibility.
            </span>
          </motion.div>
        </div>
        <div className="service-ribbon">
          <span>ONE HOME FOR YOUR RECURRING WORLD</span>
          <div>
            {[
              "Netflix",
              "Spotify",
              "Canva",
              "ChatGPT",
              "Google One",
              "YouTube Premium",
            ].map((name) => (
              <div className="ribbon-service" key={name}>
                <Brand
                  s={{
                    name,
                  }}
                />
                <span>{name}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="preview">
          <div className="preview-top">
            <span className="logo">
              <Leaf size={20} /> SubSave
            </span>
            <span className="badge">PRODUCT PREVIEW · ILLUSTRATIVE DATA</span>
          </div>
          <div className="preview-grid">
            <div>
              <span className="subtle">Monthly spending</span>
              <h2>
                ₹3,247<span className="subtle"> / month</span>
              </h2>
              <div className="mini-chart">
                {[34, 58, 44, 65, 52, 80, 71, 89, 60, 75, 56, 47].map(
                  (x, i) => (
                    <motion.div
                      key={i}
                      style={{
                        height: x + "%",
                        transformOrigin: "bottom",
                      }}
                      initial={
                        reducedMotion
                          ? false
                          : {
                              scaleY: 0.1,
                            }
                      }
                      whileInView={{
                        scaleY: 1,
                      }}
                      viewport={{
                        once: true,
                      }}
                      transition={{
                        duration: 0.6,
                        delay: i * 0.04,
                        ease: "easeOut",
                      }}
                    />
                  ),
                )}
              </div>
            </div>
            <div className="preview-insight">
              <span className="green-label">
                <Sparkles size={16} /> A smarter way to save
              </span>
              <h3>Make room for what matters.</h3>
              <p>
                See unused services, upcoming renewals, and opportunities to
                spend more intentionally.
              </p>
              <div className="preview-service">
                <Brand
                  s={{
                    name: "Netflix",
                  }}
                />
                <div>
                  Netflix<small>Review before your next renewal</small>
                </div>
                <ArrowUpRight size={20} />
              </div>
            </div>
          </div>
        </div>
      </section>
      <motion.section
        id="features"
        className="landing-section"
        initial={
          reducedMotion
            ? false
            : {
                opacity: 0,
                y: 20,
              }
        }
        whileInView={{
          opacity: 1,
          y: 0,
        }}
        viewport={{
          once: true,
          amount: 0.15,
        }}
        transition={{
          duration: 0.5,
        }}
      >
        <span className="eyebrow">LESS GUESSWORK. MORE CONTROL.</span>
        <h2>
          Everything recurring.
          <br />
          Finally in one place.
        </h2>
        <div className="feature-grid">
          {[
            [
              Layers3,
              "One clear picture",
              "Your subscriptions, costs, and renewal dates in one organized space.",
            ],
            [
              ScanLine,
              "Find the quiet expenses",
              "Transparent rules flag low usage and overlapping services.",
            ],
            [
              CalendarDays,
              "Stay ahead of renewals",
              "Helpful reminders give you time to make the right decision.",
            ],
          ].map(([I, t, d]) => (
            <motion.article
              key={t}
              whileHover={
                reducedMotion
                  ? {}
                  : {
                      y: -5,
                    }
              }
              transition={{
                duration: 0.2,
              }}
            >
              <I />
              <h3>{t}</h3>
              <p>{d}</p>
            </motion.article>
          ))}
        </div>
      </motion.section>
      <motion.section
        id="how"
        className="landing-section how"
        initial={
          reducedMotion
            ? false
            : {
                opacity: 0,
                y: 20,
              }
        }
        whileInView={{
          opacity: 1,
          y: 0,
        }}
        viewport={{
          once: true,
          amount: 0.15,
        }}
        transition={{
          duration: 0.5,
        }}
      >
        <h2>Three steps to more intentional spending.</h2>
        <div className="feature-grid">
          {[
            [
              "01",
              "Bring it all together",
              "Add your services and the actual amount you pay.",
            ],
            [
              "02",
              "Build a clearer picture",
              "Record usage and discover what is worth keeping.",
            ],
            [
              "03",
              "Keep more of your money",
              "Review recommendations and choose what works for you.",
            ],
          ].map(([n, t, d]) => (
            <article key={n}>
              <span className="step-number">{n}</span>
              <h3>{t}</h3>
              <p>{d}</p>
            </article>
          ))}
        </div>
      </motion.section>
      <motion.section
        id="benefits"
        className="calculator landing-section"
        initial={
          reducedMotion
            ? false
            : {
                opacity: 0,
                y: 20,
              }
        }
        whileInView={{
          opacity: 1,
          y: 0,
        }}
        viewport={{
          once: true,
          amount: 0.15,
        }}
        transition={{
          duration: 0.5,
        }}
      >
        <div>
          <span className="eyebrow">SMALL CHANGES ADD UP</span>
          <h2>
            What could you
            <br />
            put back in your pocket?
          </h2>
          <p>
            Explore an estimate. Your actual savings depend on which services
            you choose to stop paying for.
          </p>
        </div>
        <div className="panel">
          <label>
            Monthly subscription spending <strong>{money(spend)}</strong>
            <input
              type="range"
              min="0"
              max="20000"
              step="100"
              value={spend}
              onChange={(e) => setSpend(+e.target.value)}
            />
          </label>
          <label>
            Potential unused share <strong>{unused}%</strong>
            <input
              type="range"
              min="0"
              max="100"
              value={unused}
              onChange={(e) => setUnused(+e.target.value)}
            />
          </label>
          <span className="subtle">Potential annual savings</span>
          <h2 className="green">{money(((spend * unused) / 100) * 12)}</h2>
          <small>Illustrative estimate, not a guarantee.</small>
        </div>
      </motion.section>
      <section className="landing-section faq">
        <h2>A little more clarity.</h2>
        {[
          [
            "Does SubSave track my activity automatically?",
            "No. You record usage manually. SubSave cannot see your activity inside external services.",
          ],
          [
            "Will SubSave cancel subscriptions for me?",
            "No. Review a service’s cancellation options, complete cancellation externally, and confirm its status here.",
          ],
          [
            "How are waste recommendations calculated?",
            "Rules consider recorded inactivity, self-reported usage frequency, category overlap, cost, and renewal timing. Each score includes an explanation.",
          ],
          [
            "Are projected savings money I have already saved?",
            "No. Potential savings are estimates. Realized savings require confirmed avoided costs.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus size={17} />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <section className="home-cta">
        <div>
          <span className="eyebrow">MAKE ROOM FOR MORE</span>
          <h2>
            Keep the subscriptions you love.
            <br />
            Let go of the ones you don’t.
          </h2>
          <p>A little clarity is a good place to start.</p>
        </div>
        <Link className="btn" to="/register">
          Find your clarity <ArrowRight size={17} />
        </Link>
        <Leaf className="cta-leaf" aria-hidden="true" />
      </section>
      <footer>
        <Link className="logo" to="/">
          <Leaf /> SubSave.
        </Link>
        <span>Stop paying for what you don’t use.</span>
        <span>Built for more intentional spending.</span>
      </footer>
    </div>
  );
}
