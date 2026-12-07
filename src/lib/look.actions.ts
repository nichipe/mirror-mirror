"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { LOOK_COOKIE, parseLook } from "@/lib/look";

export async function setLook(value: string) {
  (await cookies()).set(LOOK_COOKIE, parseLook(value), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
}
