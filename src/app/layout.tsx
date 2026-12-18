import "./globals.css";
export const metadata = {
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
 return <html lang="en" suppressHydrationWarning><body>{children}</body></html>
}
