'use client'

import { useState } from 'react'
import Image, { type StaticImageData } from 'next/image'
import bakery1 from '@/assets/examples/bakery-1.jpg'
import bakery2 from '@/assets/examples/bakery-2.jpg'
import bakery3 from '@/assets/examples/bakery-3.jpg'
import gym1 from '@/assets/examples/gym-1.jpg'
import gym2 from '@/assets/examples/gym-2.jpg'
import gym3 from '@/assets/examples/gym-3.jpg'
import plumber1 from '@/assets/examples/plumber-1.jpg'
import plumber2 from '@/assets/examples/plumber-2.jpg'
import plumber3 from '@/assets/examples/plumber-3.jpg'
import salon1 from '@/assets/examples/salon-1.jpg'
import salon2 from '@/assets/examples/salon-2.jpg'
import salon3 from '@/assets/examples/salon-3.jpg'
import g from './grow.module.css'

const DAYS = ['Monday', 'Wednesday', 'Friday']

// Pictures drawn by the planner itself (src/lib/planner/card.tsx) for businesses that do not exist.
const examples: { kind: string; posts: { picture: StaticImageData; headline: string; caption: string }[] }[] = [
  {
    kind: 'Bakery',
    posts: [
      { picture: bakery1, headline: 'Order your birthday cake by Thursday', caption: 'Weekend party? Order by Thursday and we will have it ready for Saturday morning.' },
      { picture: bakery2, headline: 'Warm sourdough, out at 7 am', caption: 'The first loaves are out at 7. Come early, the seeded ones go fast.' },
      { picture: bakery3, headline: 'How to keep bread fresh longer', caption: 'Skip the fridge. A paper bag on the counter keeps the crust just right.' },
    ],
  },
  {
    kind: 'Hair salon',
    posts: [
      { picture: salon1, headline: 'Make your color last longer', caption: 'Cooler water, fewer washes and a little shade in summer. Your color will thank you.' },
      { picture: salon2, headline: 'Midweek trims, no waiting', caption: 'Tuesdays and Wednesdays are our quiet days. Book a trim and take your time.' },
      { picture: salon3, headline: 'New year, new cut?', caption: 'Not sure what would suit you? Bring a photo and we will talk it over first.' },
    ],
  },
  {
    kind: 'Plumber',
    posts: [
      { picture: plumber1, headline: 'Know where your shutoff valve is?', caption: 'Take two minutes to find it today. In a leak, it is the first thing you will need.' },
      { picture: plumber2, headline: '3 things to keep out of the drain', caption: 'Cooking fat, coffee grounds and wipes, even the "flushable" ones.' },
      { picture: plumber3, headline: 'Water heater making noise?', caption: 'A rumble often means sediment in the tank. Send us a message and we will take a look.' },
    ],
  },
  {
    kind: 'Gym',
    posts: [
      { picture: gym1, headline: 'Never lifted before? Start here', caption: 'Our Monday class is for complete beginners. Wear comfortable shoes, we have the rest.' },
      { picture: gym2, headline: '20 minutes still counts', caption: 'Busy week? Squats, push-ups, rows. Three rounds and you are done.' },
      { picture: gym3, headline: 'Bring a friend on Friday', caption: 'Training is easier with company. Your friend trains free on their first visit.' },
    ],
  },
]

/** Lets visitors see posts for a business like theirs before they type anything. */
export function ExamplePosts() {
  const [chosen, setChosen] = useState(0)
  return (
    <figure className={g.examples}>
      <div className={g.kinds} role="group" aria-label="Show example posts for">
        {examples.map(({ kind }, index) => (
          <button key={kind} type="button" aria-pressed={index === chosen} onClick={() => setChosen(index)}>{kind}</button>
        ))}
      </div>
      {/* All sets are on the page, so switching shows the pictures at once */}
      {examples.map(({ kind, posts }, index) => (
        <div key={kind} className={g.postRow} hidden={index !== chosen}>
          {posts.map((post, day) => (
            <div key={post.headline} className={g.post}>
              <Image src={post.picture} alt={`Example post: ${post.headline}`} sizes="(max-width: 680px) 62vw, 230px" loading="eager" fetchPriority={index === 0 ? 'high' : 'low'} />
              <div><small>{DAYS[day]}</small><p>{post.caption}</p></div>
            </div>
          ))}
        </div>
      ))}
      <figcaption>Example posts for made-up businesses</figcaption>
    </figure>
  )
}
