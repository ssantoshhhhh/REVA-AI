'use client';

import { useUser } from "@clerk/nextjs";

export default function Home() {
  const { user, isLoaded } = useUser();

  if (!isLoaded) {
    return (
      <div className="grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20 font-[family-name:var(--font-geist-sans)]">
        <main className="flex flex-col gap-8 row-start-2 items-center sm:items-start">
          <div>
            <h1 className="text-4xl font-bold">Loading...</h1>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20 font-[family-name:var(--font-geist-sans)]">
      <main className="flex flex-col gap-8 row-start-2 items-center sm:items-start">
        {user ? (
          <div>
            <h1 className="text-4xl font-bold">Welcome to Reva AI!</h1>
            <p className="text-lg">Hello, {user.firstName || user.emailAddresses[0].emailAddress}!</p>
            <p className="text-sm text-gray-600">You are successfully authenticated.</p>
          </div>
        ) : (
          <div>
            <h1 className="text-4xl font-bold">Welcome to Reva AI</h1>
            <p className="text-lg">Please sign in to continue.</p>
          </div>
        )}
      </main>
    </div>
  );
}
