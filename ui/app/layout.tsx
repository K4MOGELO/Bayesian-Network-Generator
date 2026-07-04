import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { ModelProvider } from "@/lib/model-context";
import { Toaster } from "sonner";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "BN Generator",
  description: "Bayesian Network Generator — learn, inspect and synthesise tabular data",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ModelProvider>
          <div className="flex h-screen overflow-hidden">
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
              <Topbar />
              <main className="flex-1 overflow-y-auto px-8 py-8">
                <div className="max-w-[1100px] mx-auto">{children}</div>
              </main>
            </div>
          </div>
        </ModelProvider>
        <Toaster theme="light" position="bottom-right" />
      </body>
    </html>
  );
}
