import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgriCast AI | Crop Yield & Production Forecasting Engine",
  description: "Multi-horizon probabilistic crop yield and production forecasting.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-screen bg-[#F8FAF9] font-sans text-[#0F172A] antialiased">
        {children}
      </body>
    </html>
  );
}
