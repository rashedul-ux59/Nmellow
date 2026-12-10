import { redirect } from 'next/navigation'

// Compatibility for the interrupted update; Discover is an in-app root view.
export default function LegacyDiscoverEntry() { redirect('/') }
