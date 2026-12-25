import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { PlanFrame } from '@/app/build-my-posts/frame'
import { productsOnSale } from '@/lib/access'
import { contactAbout, GROW, GROW_IDS, type GrowId } from '@/lib/grow'
import { priceLabel, PRODUCTS, type ProductId } from '@/lib/products'
import s from '../marketing.module.css'
import { WebsiteStart } from '../website-start'
import g from './grow.module.css'

/** The shared parts of the pages under /grow. */
export function GrowPage({ children }: { children: React.ReactNode }) {
  return <PlanFrame><main className={g.page}>{children}</main></PlanFrame>
}

export function GrowHero({ title, text, action, children }: { title: React.ReactNode; text: string; action: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={`${s.hero} ${g.hero}`}>
      <div className={`${s.container} ${g.heroGrid}`}>
        <div className={g.heroText}>
          <h1>{title}</h1>
          <p>{text}</p>
          {action}
        </div>
        <div className={g.heroSide}>{children}</div>
      </div>
    </section>
  )
}

export function Section({ title, text, pale = false, children }: { title: string; text?: string; pale?: boolean; children: React.ReactNode }) {
  return (
    <section className={`${g.section} ${pale ? g.pale : ''}`}>
      <div className={s.container}>
        <div className={g.head}><h2>{title}</h2>{text && <p>{text}</p>}</div>
        {children}
      </div>
    </section>
  )
}

/** One product on its own, next to its heading. */
export function Offer({ product, title, text }: { product: ProductId; title: string; text: string }) {
  return (
    <section className={`${g.section} ${g.pale}`}>
      <div className={`${s.container} ${g.offerGrid}`}>
        <div><h2>{title}</h2><p>{text}</p></div>
        <ProductCard product={product} />
      </div>
    </section>
  )
}

export function Points({ items, numbered = false }: { items: { title: string; text: string }[]; numbered?: boolean }) {
  const List = numbered ? 'ol' : 'ul'
  return (
    <List className={g.points}>
      {items.map((item, index) => (
        <li key={item.title}>
          {numbered && <span className={g.number} aria-hidden="true">{index + 1}</span>}
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </li>
      ))}
    </List>
  )
}

/** The button for a product: buy it once it is on sale, and until then talk to us. */
export function ProductAction({ product }: { product: Exclude<ProductId, 'social'> }) {
  const onSale = productsOnSale().includes(product)
  return (
    <div className={g.action}>
      {onSale
        ? <Link className={`${s.btn} ${s.btnPrimary}`} href="/auth/register?next=/dashboard/tools">Get started <ArrowRight size={18} aria-hidden="true" /></Link>
        : <Link className={`${s.btn} ${s.btnPrimary}`} href={contactAbout(product)}>Talk to us about it <ArrowRight size={18} aria-hidden="true" /></Link>}
      <span>{onSale ? `${priceLabel(product)} a month. Cancel any time.` : `Coming soon, ${priceLabel(product)} a month.`}</span>
    </div>
  )
}

export function ProductCard({ product, href }: { product: ProductId; href?: string }) {
  const { name, description, included } = PRODUCTS[product]
  const onSale = productsOnSale().includes(product)
  return (
    <div className={g.product}>
      <div className={g.productTop}><h3>{name}</h3>{!onSale && <span className={g.soon}>Coming soon</span>}</div>
      <p className={g.price}><strong>{priceLabel(product)}</strong> a month</p>
      <p>{description}</p>
      <ul>{included.map((item) => <li key={item}><Check size={18} aria-hidden="true" />{item}</li>)}</ul>
      {href && <Link className={s.textLink} href={href}>See how it works <span><ArrowRight size={16} aria-hidden="true" /></span></Link>}
    </div>
  )
}

export function Goals({ except, title = 'Something else on your mind?' }: { except: GrowId; title?: string }) {
  return (
    <Section title={title}>
      <div className={g.goals}>
        {GROW_IDS.filter((id) => id !== except).map((id) => (
          <Link key={id} href={GROW[id].href}>
            <strong>{GROW[id].goal}</strong>
            <span>{GROW[id].text}</span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </Section>
  )
}

/** The end of every page: the one thing people can try at once. */
export function TryPosts({ title = 'Start today with 3 free posts', text = 'See what we would write for your business. It takes a minute or two.' }: { title?: string; text?: string }) {
  return (
    <section className={g.end}>
      <div className={s.container}>
        <h2>{title}</h2>
        <p>{text}</p>
        <WebsiteStart />
        <p className={g.talk}>Rather talk to a person? <Link href="/contact">Book a call</Link></p>
      </div>
    </section>
  )
}
