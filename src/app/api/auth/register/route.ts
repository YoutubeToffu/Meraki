import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'
import { z } from 'zod'
import { findUserByEmail, freeSlug } from '@/lib/accounts'

export const dynamic = 'force-dynamic'

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().toLowerCase().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  organizationName: z.string().min(2, 'Organization name must be at least 2 characters'),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { name, email, password, organizationName } = registerSchema.parse(body)

    const existingUser = await findUserByEmail(email)

    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      )
    }

    const hashedPassword = await bcrypt.hash(password, 12)

    const slug = await freeSlug(organizationName)

    const organization = await prisma.organization.create({
      data: {
        name: organizationName,
        slug,
        // New accounts start with the short menu; "More tools" shows the rest
        plannerAccount: { create: { simpleMenu: true } },
        users: {
          create: {
            email,
            name,
            password: hashedPassword,
            role: 'OWNER',
          },
        },
      },
      include: { users: true },
    })

    return NextResponse.json(
      { message: 'Account created successfully' },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    console.error('Registration error:', error)
    return NextResponse.json(
      { error: 'Failed to create account' },
      { status: 500 }
    )
  }
}
