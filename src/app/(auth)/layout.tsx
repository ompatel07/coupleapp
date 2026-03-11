export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="absolute inset-0 z-0 bg-gradient-to-br from-rose-50 to-purple-50 dark:from-background dark:to-background pointer-events-none" />
      <div className="w-full max-w-md z-10">
        {children}
      </div>
    </div>
  );
}
