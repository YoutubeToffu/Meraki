// Where to go after signing in or up: the page in ?next=, but only inside the app.
export function afterSignIn(): string {
  const next = new URLSearchParams(window.location.search).get('next') || ''
  return /^\/dashboard(\/[\w-]+)*$/.test(next) ? next : '/dashboard'
}
