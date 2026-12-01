import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname
  const isDashboardRoute = pathname.startsWith('/dashboard')
  const isVendorRoute = pathname.startsWith('/vendor')
  const isAdminRoute = pathname.startsWith('/admin')

  if ((isDashboardRoute || isVendorRoute || isAdminRoute) && !user) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.searchParams.set('redirectTo', pathname)
    return NextResponse.redirect(loginUrl)
  }

  if (user && (isDashboardRoute || isVendorRoute || isAdminRoute)) {
    let userRole = user.user_metadata?.role as string | undefined
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    if (profile?.role) {
      userRole = profile.role
    }

    if (isAdminRoute && userRole !== 'admin') {
      const targetUrl = request.nextUrl.clone()
      targetUrl.pathname = userRole === 'vendor' ? '/vendor/dashboard' : '/dashboard'
      return NextResponse.redirect(targetUrl)
    }

    if (isVendorRoute && userRole && userRole !== 'vendor') {
      const targetUrl = request.nextUrl.clone()
      targetUrl.pathname = userRole === 'admin' ? '/admin/vendors' : '/dashboard'
      return NextResponse.redirect(targetUrl)
    }

    if (isDashboardRoute && (userRole === 'vendor' || userRole === 'admin')) {
      const targetUrl = request.nextUrl.clone()
      targetUrl.pathname = userRole === 'admin' ? '/admin/vendors' : '/vendor/dashboard'
      return NextResponse.redirect(targetUrl)
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
