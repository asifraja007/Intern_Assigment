import type { Metadata } from 'next'
import "./globals.css";
import { AuthProvider } from '@/components/auth-provider'
const appOrigin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') ?? 'http://localhost:5000'

export const metadata: Metadata = {
 metadataBase: new URL(appOrigin),
 title:"TokenTrim AI | LLM cost calculator",
 description:"Estimate monthly API costs and compare model prices without an account.",
 openGraph: {
  title: 'TokenTrim AI | LLM cost calculator',
  description: 'Find trustworthy LLM cost opportunities before you change a model.',
  type: 'website',
 },
 twitter: { card: 'summary_large_image' },
};
export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth"><body><AuthProvider>{children}</AuthProvider></body></html>
}
