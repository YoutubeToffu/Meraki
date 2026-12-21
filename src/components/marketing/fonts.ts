import { DM_Sans, Manrope } from 'next/font/google'

const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' })
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' })

export const marketingFonts = `${dmSans.variable} ${manrope.variable}`
