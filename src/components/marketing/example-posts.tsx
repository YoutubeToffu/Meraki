import Image from 'next/image'
import s from './marketing.module.css'
import first from '@/assets/examples/bakery-1.jpg'
import second from '@/assets/examples/bakery-2.jpg'
import third from '@/assets/examples/bakery-3.jpg'

// Pictures drawn by the planner itself (src/lib/planner/card.tsx) for a bakery that does not exist.
const posts = [
  { picture: second, day: 'Monday', alt: 'Example post: Order your birthday cake by Thursday', caption: 'Weekend party? Order by Thursday and we will have it ready for Saturday morning.' },
  { picture: first, day: 'Wednesday', alt: 'Example post: Warm sourdough, out at 7 am', caption: 'The first loaves are out at 7. Come early, the seeded ones go fast.' },
  { picture: third, day: 'Friday', alt: 'Example post: How to keep bread fresh longer', caption: 'Skip the fridge. A paper bag on the counter keeps the crust just right.' },
]

export function ExamplePosts() {
  return (
    <figure className={s.examples}>
      <div className={s.exampleRow}>
        {posts.map((post) => (
          <div key={post.day} className={s.examplePost}>
            <Image src={post.picture} alt={post.alt} sizes="(max-width: 680px) 50vw, 300px" priority />
            <div><small>{post.day}</small><p>{post.caption}</p></div>
          </div>
        ))}
      </div>
      <figcaption>Example posts for a made-up bakery</figcaption>
    </figure>
  )
}
