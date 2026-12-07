"use client";

import { useFormStatus } from "react-dom";
import { Loader2, LogOut } from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import { Button } from "@/components/ui";
import { cleanupDevice } from "@/lib/push-client";

/** "Esci": prima spegne le notifiche e cancella i dati salvati offline su questo dispositivo. */
export function LogoutButton() {
  return (
    <form
      action={async () => {
        await cleanupDevice();
        await logout();
      }}
    >
      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending}
      className="glass w-full !bg-[var(--glass)] !text-red-600 dark:!text-red-400"
    >
      {pending ? <Loader2 className="size-5 animate-spin" /> : <LogOut className="size-5" />} Esci
    </Button>
  );
}
